'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Loader2 } from 'lucide-react';

import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

const WINGS = [
  'Core Leadership',
  'Generative AI',
  'Data Science & ML',
  'Azure Cloud',
  'Web & App Dev',
  'Event Management',
  'Public Relations',
  'Media & Marketing',
  'Creativity',
];

const onboardingSchema = z.object({
  role: z.string().min(2, 'Please enter your role or designation.'),
  categoryId: z.string().optional(),
  subDomain: z.string().optional(),
  linkedin: z.string().url('A valid LinkedIn URL is required.'),
  image: z
    .any()
    .refine((files) => files?.length === 1, 'Profile image is required.')
    .refine((files) => files?.[0]?.size <= MAX_FILE_SIZE, 'Max file size is 5MB.')
    .refine(
      (files) => ACCEPTED_IMAGE_TYPES.includes(files?.[0]?.type),
      '.jpg, .jpeg, .png and .webp files are accepted.'
    ),
});

type OnboardingFormValues = z.infer<typeof onboardingSchema>;

interface OnboardingFormProps {
  initialRole?: string;
  initialCategoryId?: string;
  initialSubDomain?: string;
  categories?: Array<{ id: string; name: string; subDomain?: string }>;
  onComplete: (formData: FormData) => Promise<{ error?: string }>;
}

export function OnboardingForm({
  initialRole = '',
  initialCategoryId = '',
  initialSubDomain = '',
  categories = [],
  onComplete,
}: OnboardingFormProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();

  const form = useForm<OnboardingFormValues>({
    resolver: zodResolver(onboardingSchema),
    defaultValues: {
      role: initialRole,
      categoryId: initialCategoryId,
      subDomain: initialSubDomain,
      linkedin: '',
    },
  });

  const onSubmit = async (values: OnboardingFormValues) => {
    setIsSubmitting(true);
    const formData = new FormData();
    formData.append('role', values.role.trim());
    if (values.categoryId) {
      formData.append('categoryId', values.categoryId);
      const selectedCat = categories.find((c) => c.id === values.categoryId);
      if (selectedCat) {
        formData.append('categoryName', selectedCat.name);
      }
    }
    if (values.subDomain) {
      formData.append('subDomain', values.subDomain);
    }
    formData.append('linkedin', values.linkedin.trim());
    formData.append('image', values.image[0]);

    try {
      const result = await onComplete(formData);
      if (result.error) {
        throw new Error(result.error);
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'An unknown error occurred.';
      const { logClientError } = await import('@/lib/error-logger');
      await logClientError(
        'Failed to complete profile onboarding',
        error,
        'OnboardingForm',
        'unknown'
      );
      toast({
        variant: 'destructive',
        title: 'Oh no! Something went wrong.',
        description: errorMessage,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
        <FormField
          control={form.control}
          name="role"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Role / Designation</FormLabel>
              <FormControl>
                <Input placeholder="e.g. Tech Lead, Cloud Member, Designer" {...field} />
              </FormControl>
              <FormDescription>Shown on the Team page and your Digital ID card.</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        {categories.length > 0 && (
          <FormField
            control={form.control}
            name="categoryId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Team Section</FormLabel>
                <Select onValueChange={field.onChange} defaultValue={field.value}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Select team section" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {categories.map((cat) => (
                      <SelectItem key={cat.id} value={cat.id}>
                        {cat.name}
                        {cat.subDomain ? ` — ${cat.subDomain}` : ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        )}

        <FormField
          control={form.control}
          name="subDomain"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Wing / Domain</FormLabel>
              <Select onValueChange={field.onChange} defaultValue={field.value}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder="Select your wing" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {WINGS.map((wing) => (
                    <SelectItem key={wing} value={wing}>
                      {wing}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="image"
          render={({ field: { onChange, value: _value, ...rest } }) => (
            <FormItem>
              <FormLabel>Profile Image</FormLabel>
              <FormControl>
                <Input
                  type="file"
                  accept="image/*"
                  onChange={(e) => onChange(e.target.files)}
                  {...rest}
                />
              </FormControl>
              <FormDescription>Please upload a clear, professional headshot.</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="linkedin"
          render={({ field }) => (
            <FormItem>
              <FormLabel>LinkedIn Profile URL</FormLabel>
              <FormControl>
                <Input placeholder="https://www.linkedin.com/in/your-profile" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <Button type="submit" disabled={isSubmitting} className="w-full">
          {isSubmitting ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Activating Profile...
            </>
          ) : (
            'Complete Profile & Get Digital ID'
          )}
        </Button>
      </form>
    </Form>
  );
}
