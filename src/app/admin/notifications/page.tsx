'use client';

import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { getNotifications, addNotification, deleteNotification } from '@/lib/go-client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader2, Plus, Trash2 } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { logClientError } from '@/lib/error-logger';
import { useAuth } from '@/lib/auth-context';
import { ConfirmDeleteDialog } from '@/components/admin/confirm-delete-dialog';

const notificationSchema = z.object({
  message: z.string().min(1, 'Notification message cannot be empty.'),
});

type NotificationFormValues = z.infer<typeof notificationSchema>;

interface Notification {
    id: string;
    message: string;
}

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleting, setIsDeleting] = useState<string | null>(null);
  const [deleteNotificationId, setDeleteNotificationId] = useState<string | null>(null);
  const { toast } = useToast();
  const { user } = useAuth();

  const form = useForm<NotificationFormValues>({
    resolver: zodResolver(notificationSchema),
    defaultValues: { message: '' },
  });

  const fetchNotifications = async () => {
    setIsLoading(true);
    const result = await getNotifications();
    if (result.error) {
        toast({ variant: 'destructive', title: 'Error', description: result.error });
        setNotifications([]);
    } else {
        setNotifications(result.notifications || []);
    }
    setIsLoading(false);
  };

  useEffect(() => {
    fetchNotifications();
  }, []);

  const onSubmit = async (values: NotificationFormValues) => {
    setIsSubmitting(true);
    try {
      const result = await addNotification(values);
      if (result.error) {
          throw new Error(result.error);
      }
      toast({ title: 'Success', description: 'Notification added successfully.' });
      form.reset();
      await fetchNotifications();
    } catch (error: any) {
      await logClientError(
        'Failed to add announcement ticker message',
        error,
        'NotificationsPage',
        user?.email || 'unknown'
      );
      toast({ variant: 'destructive', title: 'Error', description: error.message });
    } finally {
      setIsSubmitting(false);
    }
  };
  
  const handleDelete = (id: string) => {
    setDeleteNotificationId(id);
  };

  const handleDeleteConfirm = async () => {
    if (!deleteNotificationId) return;
    const id = deleteNotificationId;
    setIsDeleting(id);
    try {
      const result = await deleteNotification(id);
      if (result.error) {
          throw new Error(result.error);
      }
      toast({ title: 'Success', description: 'Notification deleted successfully.' });
      setDeleteNotificationId(null);
      await fetchNotifications();
    } catch (error: any) {
      await logClientError(
        `Failed to delete announcement ticker message ID: ${id}`,
        error,
        'NotificationsPage',
        user?.email || 'unknown'
      );
      toast({ variant: 'destructive', title: 'Error', description: error.message });
    } finally {
      setIsDeleting(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
          Announcement Ticker
        </h1>
        <p className="text-xs text-white/45 mt-1">Manage the scrolling announcement bar at the top of the public website.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Form to add notifications */}
        <div className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] overflow-hidden">
          <div className="p-5 border-b border-white/[0.06]">
            <h2 className="text-sm font-semibold text-white">Add Announcement</h2>
            <p className="text-xs text-white/45 mt-1">
              Publish a new message to the top scrolling ticker.
            </p>
          </div>
          <div className="p-5">
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="message"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="sr-only">Message</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g., Chapter 4.0 recruitment is live!" {...field} className="h-10 rounded-xl border-white/10 bg-[#050507] text-sm text-white placeholder:text-white/30" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button type="submit" disabled={isSubmitting} className="w-full h-10 rounded-xl bg-[#4285F4] hover:bg-[#3367D6] text-white font-semibold text-xs">
                  {isSubmitting ? (
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  ) : (
                    <Plus className="h-4 w-4 mr-2" />
                  )}
                  Add to Ticker
                </Button>
              </form>
            </Form>
          </div>
        </div>

        {/* List of current notifications */}
        <div className="lg:col-span-2 rounded-2xl border border-white/[0.08] bg-[#0B0B0D] overflow-hidden">
          <div className="p-5 border-b border-white/[0.06]">
              <h2 className="text-sm font-semibold text-white">Active Announcements</h2>
              <p className="text-xs text-white/45 mt-1">
                  Currently looping across the public portal header.
              </p>
          </div>
          <div className="p-5">
              {isLoading ? (
                  <div className="flex justify-center items-center h-24">
                      <Loader2 className="h-5 w-5 animate-spin text-[#4285F4]" />
                  </div>
              ) : notifications.length > 0 ? (
                  <ul className="divide-y divide-white/[0.05]">
                      {notifications.map((notification) => (
                          <li key={notification.id} className="flex items-center justify-between gap-3 py-3.5 first:pt-0 last:pb-0">
                              <p className="text-sm text-white/85 font-medium">{notification.message}</p>
                              <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => handleDelete(notification.id)}
                                  disabled={isDeleting === notification.id}
                                  className="h-8 w-8 hover:bg-rose-500/15 text-white/40 hover:text-rose-400 rounded-lg shrink-0"
                              >
                                  {isDeleting === notification.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                              </Button>
                          </li>
                      ))}
                  </ul>
              ) : (
                  <p className="text-center text-white/40 text-xs py-8">No announcements active.</p>
              )}
          </div>
        </div>
      </div>

      <ConfirmDeleteDialog
        isOpen={deleteNotificationId !== null}
        onClose={() => setDeleteNotificationId(null)}
        onConfirm={handleDeleteConfirm}
        title="Delete Announcement?"
        description="This action cannot be undone. This will permanently delete this announcement ticker message from the website header bar."
        isLoading={isDeleting !== null}
      />
    </div>
  );
}