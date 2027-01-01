
"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

import { createTeamCategory, updateTeamCategory } from "@/lib/go-client";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { logClientError } from "@/lib/error-logger";
import { useAuth } from "@/lib/auth-context";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";


const teamCategorySchema = z.object({
  name: z.string({ required_error: "Please select a main category."}),
  subDomain: z.string().min(2, "Sub-domain name is required."),
  order: z.coerce.number().min(0, "Order must be a positive number."),
});

type FormValues = z.infer<typeof teamCategorySchema>;

interface TeamCategoryFormProps {
    category?: FormValues & { id: string };
}

const mainCategories = ["Core Team", "Technical Team", "Non-Technical Team"];

export function TeamCategoryForm({ category }: TeamCategoryFormProps) {
    const router = useRouter();
    const [isSubmitting, setIsSubmitting] = useState(false);
    const { toast } = useToast();
    const { user } = useAuth();

    const form = useForm<FormValues>({
        resolver: zodResolver(teamCategorySchema),
        defaultValues: {
            name: category?.name || "",
            subDomain: category?.subDomain || "",
            order: category?.order || 0,
        },
    });

    const onSubmit = async (values: FormValues) => {
        setIsSubmitting(true);
        try {
            let result;
            if (category) {
                result = await updateTeamCategory(category.id, values);
            } else {
                result = await createTeamCategory(values);
            }

            if (result.error) {
                throw new Error(result.error);
            }

            toast({
                title: category ? "Category Updated!" : "Category Created!",
                description: `The category "${values.subDomain}" has been saved successfully.`,
            });
            router.push('/admin/team/categories');
            router.refresh();

        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : "An unknown error occurred.";
            await logClientError(
                category ? `Failed to update team category: ${values.subDomain}` : `Failed to create team category: ${values.subDomain}`,
                error,
                "TeamCategoryForm",
                user?.email || "unknown"
            );
            toast({
                variant: "destructive",
                title: "Oh no! Something went wrong.",
                description: errorMessage,
            });
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">

                 <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                    <FormItem>
                        <FormLabel>Main Category</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                            <SelectTrigger>
                            <SelectValue placeholder="Select the main category" />
                            </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                            {mainCategories.map(cat => <SelectItem key={cat} value={cat}>{cat}</SelectItem>)}
                        </SelectContent>
                        </Select>
                        <FormMessage />
                    </FormItem>
                    )}
                />

                <FormField
                    control={form.control}
                    name="subDomain"
                    render={({ field }) => (
                        <FormItem>
                            <FormLabel>Sub-Domain Name</FormLabel>
                            <FormControl>
                                <Input placeholder="e.g., Generative AI or Lead Advisors" {...field} />
                            </FormControl>
                             <FormDescription>
                                This is the specific name of the team or wing.
                            </FormDescription>
                            <FormMessage />
                        </FormItem>
                    )}
                />

                <FormField
                    control={form.control}
                    name="order"
                    render={({ field }) => (
                        <FormItem>
                            <FormLabel>Display Order</FormLabel>
                            <FormControl>
                                <Input type="number" {...field} />
                            </FormControl>
                             <FormDescription>
                                Lower numbers appear first within each main category.
                            </FormDescription>
                            <FormMessage />
                        </FormItem>
                    )}
                />

                <Button type="submit" disabled={isSubmitting}>
                    {isSubmitting ? (
                        <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            Saving...
                        </>
                    ) : (
                        category ? "Update Category" : "Create Category"
                    )}
                </Button>
            </form>
        </Form>
    );
}
