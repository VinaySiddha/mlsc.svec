"use client";

import { useState, useId, useMemo, useEffect } from "react";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import {
  Calendar as CalendarIcon,
  Loader2,
  Trash2,
  Plus,
  Clock,
  MapPin,
  Link2,
  Users,
  Image as ImageIcon,
  Upload,
  CheckCircle2,
  AlertCircle,
  Ticket,
  SlidersHorizontal,
  Bell,
  FileText,
  Images,
  Sparkles,
  X,
} from "lucide-react";

import { createEvent, updateEvent } from "@/lib/go-client";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { logClientError } from "@/lib/error-logger";
import { useAuth } from "@/lib/auth-context";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupText,
  InputGroupTextarea,
} from "@/components/ui/input-group";
import { Popover, PopoverContent, PopoverTrigger } from "./ui/popover";
import { Calendar } from "./ui/calendar";
import { Switch } from "./ui/switch";
import { Image } from "./image";

const speakerSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(2, "Speaker name is required."),
  title: z.string().min(2, "Speaker title is required."),
  image: z.any().optional(),
  existingImageUrl: z.string().optional(),
});

const timelineEntrySchema = z.object({
  id: z.string().optional(),
  time: z.string().min(1, "Time is required."),
  description: z.string().min(3, "Description is required."),
});

const EVENT_CATEGORIES = [
  "Workshop",
  "Bootcamp",
  "Hackathon",
  "Community",
  "Talk",
  "Other",
] as const;

const eventFormSchema = z.object({
  title: z.string().min(3, "Title must be at least 3 characters."),
  description: z.string().min(10, "Description must be at least 10 characters."),
  category: z.enum(EVENT_CATEGORIES).default("Workshop"),
  date: z.date({ required_error: "An event date is required." }),
  time: z.string().min(1, "Time is required (e.g., 10:00 AM - 1:00 PM)."),
  venue: z.string().min(3, "Venue is required."),
  eventLink: z
    .string()
    .url("A valid URL is required for the event link.")
    .optional()
    .or(z.literal("")),
  feedbackLink: z
    .string()
    .url("A valid URL is required for the feedback link.")
    .optional()
    .or(z.literal("")),
  bannerImage: z.any().optional(),
  listImage: z.any().optional(),
  highlightImages: z.any().optional(),
  registrationOpen: z.boolean().default(false),
  registrationDeadline: z.date().optional(),
  registrationLimit: z.coerce
    .number()
    .min(0, "Registration limit must be a positive number.")
    .optional(),
  registrationFee: z.coerce
    .number()
    .min(0, "Registration fee must be 0 or a positive number.")
    .default(0),
  speakers: z.array(speakerSchema).optional(),
  timeline: z.array(timelineEntrySchema).optional(),
});

type FormValues = z.infer<typeof eventFormSchema>;

const branches = [
  "AIML",
  "CAI",
  "CIVIL",
  "CSDS",
  "CSE",
  "CST",
  "ECE",
  "ECT",
  "EEE",
  "MECH",
];
const years = ["1st", "2nd", "3rd", "4th"];

interface SeatLimits {
  branch?: Record<string, number>;
  year?: Record<string, number>;
}

interface EventFormProps {
  event?: Omit<
    FormValues,
    "speakers" | "timeline" | "bannerImage" | "listImage" | "highlightImages"
  > & {
    id: string;
    speakers?: { name: string; title: string; image: string }[];
    timeline?: { time: string; description: string }[];
    bannerImage?: string;
    listImage?: string;
    highlightImages?: string[];
    seatLimits?: SeatLimits;
  };
}

function RequiredMark() {
  return (
    <span className="ml-1 inline-flex items-center text-[10px] font-bold uppercase tracking-wider text-rose-400">
      *
    </span>
  );
}

function OptionalPill({ label = "Optional" }: { label?: string }) {
  return (
    <span className="inline-flex items-center rounded-full border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-white/45">
      {label}
    </span>
  );
}

function RequiredPill() {
  return (
    <span className="inline-flex items-center rounded-full border border-rose-500/20 bg-rose-500/10 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-rose-300">
      Required
    </span>
  );
}

function SectionCard({
  icon: Icon,
  title,
  description,
  badge,
  children,
  className,
}: {
  icon: React.ElementType;
  title: string;
  description?: string;
  badge?: "required" | "optional";
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-5 sm:p-6 shadow-[0_1px_0_0_rgba(255,255,255,0.03)_inset]",
        className
      )}
    >
      <div className="mb-5 flex items-start justify-between gap-3 border-b border-white/[0.06] pb-4">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.03] text-[#4285F4]">
            <Icon className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold tracking-tight text-white">
              {title}
            </h2>
            {description && (
              <p className="mt-0.5 text-xs text-white/45">{description}</p>
            )}
          </div>
        </div>
        {badge === "required" && <RequiredPill />}
        {badge === "optional" && <OptionalPill />}
      </div>
      {children}
    </section>
  );
}

function useFilePreview(fileList: FileList | undefined | null): string | null {
  const file = fileList && fileList.length > 0 ? fileList[0] : null;
  const previewUrl = useMemo(() => {
    if (!file) return null;
    return URL.createObjectURL(file);
  }, [file]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  return previewUrl;
}

function ImageUploadTile({
  id,
  label,
  hint,
  aspectClass,
  fileList,
  existingUrl,
  onChange,
  onClear,
}: {
  id: string;
  label: string;
  hint: string;
  aspectClass: string;
  fileList: FileList | undefined;
  existingUrl?: string;
  onChange: (files: FileList | null) => void;
  onClear: () => void;
}) {
  const previewUrl = useFilePreview(fileList);
  const selectedFile = fileList && fileList.length > 0 ? fileList[0] : null;
  const activeSrc = previewUrl || existingUrl;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label
          htmlFor={id}
          className="text-xs font-medium text-white/80 flex items-center gap-2"
        >
          {label}
          <OptionalPill />
        </label>
        {selectedFile && (
          <button
            type="button"
            onClick={onClear}
            className="inline-flex items-center gap-1 text-[11px] text-white/45 hover:text-rose-400 transition-colors"
          >
            <X className="h-3 w-3" />
            Remove
          </button>
        )}
      </div>

      <label
        htmlFor={id}
        className={cn(
          "group relative flex w-full cursor-pointer flex-col items-center justify-center overflow-hidden rounded-xl border border-dashed border-white/15 bg-white/[0.02] transition-all hover:border-[#4285F4]/50 hover:bg-[#4285F4]/[0.04]",
          aspectClass
        )}
      >
        {activeSrc ? (
          <>
            {previewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewUrl}
                alt={label}
                className="h-full w-full object-cover"
              />
            ) : (
              <Image
                src={existingUrl!}
                alt={label}
                fill
                className="object-cover"
              />
            )}
            <div className="absolute inset-0 flex items-center justify-center bg-black/55 opacity-0 transition-opacity group-hover:opacity-100">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-black/70 px-3 py-1.5 text-xs font-medium text-white">
                <Upload className="h-3.5 w-3.5" />
                Replace image
              </span>
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center justify-center px-4 text-center">
            <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] text-white/45 group-hover:text-[#4285F4] transition-colors">
              <Upload className="h-4 w-4" />
            </div>
            <p className="text-xs font-medium text-white/70">
              Click to upload
            </p>
            <p className="mt-0.5 text-[11px] text-white/35">{hint}</p>
          </div>
        )}
      </label>

      <input
        id={id}
        type="file"
        accept="image/*"
        className="sr-only"
        onChange={(e) => onChange(e.target.files)}
      />

      {selectedFile ? (
        <p className="truncate text-[11px] text-white/45">
          Selected: <span className="text-white/70">{selectedFile.name}</span>
        </p>
      ) : existingUrl ? (
        <p className="text-[11px] text-white/40">
          Using current saved image. Upload a new one to replace it.
        </p>
      ) : null}
    </div>
  );
}

const fieldInputClass =
  "h-10 rounded-xl border-white/10 bg-[#050507] px-3.5 text-sm text-white placeholder:text-white/25 focus-visible:border-[#4285F4]/60 focus-visible:ring-1 focus-visible:ring-[#4285F4]/40 transition-all";

export function EventForm({ event }: EventFormProps) {
  const router = useRouter();
  const { user } = useAuth();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [notifyUsers, setNotifyUsers] = useState(false);
  const [seatLimitsEnabled, setSeatLimitsEnabled] = useState(
    !!(
      event?.seatLimits?.branch &&
      Object.keys(event.seatLimits.branch).length > 0
    ) ||
      !!(
        event?.seatLimits?.year &&
        Object.keys(event.seatLimits.year).length > 0
      )
  );
  const [branchLimits, setBranchLimits] = useState<Record<string, string>>(
    () => {
      const init: Record<string, string> = {};
      branches.forEach((b) => {
        init[b] = event?.seatLimits?.branch?.[b]?.toString() || "";
      });
      return init;
    }
  );
  const [yearLimits, setYearLimits] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    years.forEach((y) => {
      init[y] = event?.seatLimits?.year?.[y]?.toString() || "";
    });
    return init;
  });
  const { toast } = useToast();
  const uniqueId = useId();

  const getInitialSpeakers = () => {
    if (event && Array.isArray(event.speakers)) {
      return event.speakers.map((s, i) => ({
        id: `${uniqueId}-speaker-${i}`,
        name: s.name,
        title: s.title,
        image: undefined,
        existingImageUrl: s.image,
      }));
    }
    return [];
  };

  const getInitialTimeline = () => {
    if (event && Array.isArray(event.timeline)) {
      return event.timeline.map((t, i) => ({
        id: `${uniqueId}-timeline-${i}`,
        time: t.time,
        description: t.description,
      }));
    }
    return [];
  };

  const form = useForm<FormValues>({
    resolver: zodResolver(eventFormSchema),
    mode: "onChange",
    defaultValues: {
      title: event?.title || "",
      description: event?.description || "",
      category: (event as any)?.category || "Workshop",
      date: event?.date ? new Date(event.date) : new Date(),
      time: event?.time || "",
      venue: event?.venue || "",
      eventLink: event?.eventLink || "",
      feedbackLink: event?.feedbackLink || "",
      bannerImage: undefined,
      listImage: undefined,
      highlightImages: undefined,
      registrationOpen: event?.registrationOpen || false,
      registrationDeadline: event?.registrationDeadline
        ? new Date(event.registrationDeadline)
        : undefined,
      registrationLimit: event?.registrationLimit || 0,
      registrationFee: (event as any)?.registrationFee || 0,
      speakers: getInitialSpeakers(),
      timeline: getInitialTimeline(),
    },
  });

  const {
    fields: speakerFields,
    append: appendSpeaker,
    remove: removeSpeaker,
  } = useFieldArray({
    control: form.control,
    name: "speakers",
  });

  const {
    fields: timelineFields,
    append: appendTimeline,
    remove: removeTimeline,
  } = useFieldArray({
    control: form.control,
    name: "timeline",
  });

  const watched = form.watch([
    "title",
    "description",
    "category",
    "date",
    "time",
    "venue",
    "registrationOpen",
    "registrationFee",
    "highlightImages",
  ]);
  const [
    wTitle,
    wDescription,
    wCategory,
    wDate,
    wTime,
    wVenue,
    wRegOpen,
    wRegFee,
    wHighlights,
  ] = watched;

  const requiredChecks = [
    { label: "Title", done: (wTitle || "").trim().length >= 3 },
    { label: "Category", done: Boolean(wCategory) },
    { label: "Description", done: (wDescription || "").trim().length >= 10 },
    { label: "Date", done: Boolean(wDate) },
    { label: "Time", done: (wTime || "").trim().length >= 1 },
    { label: "Venue", done: (wVenue || "").trim().length >= 3 },
  ];
  const completedRequired = requiredChecks.filter((c) => c.done).length;
  const allRequiredDone = completedRequired === requiredChecks.length;

  const onSubmit = async (values: FormValues) => {
    setIsSubmitting(true);
    const formData = new FormData();

    Object.entries(values).forEach(([key, value]) => {
      if (key === "date" || key === "registrationDeadline") {
        if (value) formData.append(key, (value as Date).toISOString());
      } else if (
        ![
          "speakers",
          "timeline",
          "bannerImage",
          "listImage",
          "highlightImages",
        ].includes(key)
      ) {
        if (value !== undefined && value !== null) {
          formData.append(key, String(value));
        }
      }
    });

    if (values.bannerImage && values.bannerImage.length > 0)
      formData.append("bannerImage", values.bannerImage[0]);
    if (values.listImage && values.listImage.length > 0)
      formData.append("listImage", values.listImage[0]);
    if (values.highlightImages) {
      for (let i = 0; i < values.highlightImages.length; i++) {
        formData.append("highlightImages", values.highlightImages[i]);
      }
    }

    const speakersToSave =
      values.speakers?.map((s, index) => {
        if (s.image && s.image.length > 0) {
          formData.append(`speaker_image_${index}`, s.image[0]);
        }
        return {
          name: s.name,
          title: s.title,
          existingImageUrl: s.existingImageUrl,
        };
      }) || [];
    formData.append("speakers", JSON.stringify(speakersToSave));

    const timelineToSave =
      values.timeline?.map((t) => ({
        time: t.time,
        description: t.description,
      })) || [];
    formData.append("timeline", JSON.stringify(timelineToSave));

    if (seatLimitsEnabled) {
      const seatLimits: SeatLimits = {};
      const branchEntries = Object.entries(branchLimits).filter(
        ([, v]) => v && parseInt(v) > 0
      );
      if (branchEntries.length > 0) {
        seatLimits.branch = Object.fromEntries(
          branchEntries.map(([k, v]) => [k, parseInt(v)])
        );
      }
      const yearEntries = Object.entries(yearLimits).filter(
        ([, v]) => v && parseInt(v) > 0
      );
      if (yearEntries.length > 0) {
        seatLimits.year = Object.fromEntries(
          yearEntries.map(([k, v]) => [k, parseInt(v)])
        );
      }
      if (seatLimits.branch || seatLimits.year) {
        formData.append("seatLimits", JSON.stringify(seatLimits));
      }
    }

    if (notifyUsers && !event) {
      formData.append("notifyUsers", "true");
    }

    try {
      const result = event
        ? await updateEvent(event.id, formData)
        : await createEvent(formData);

      if (result.error) {
        throw new Error(result.error);
      }

      toast({
        title: event ? "Event Updated!" : "Event Created!",
        description: `The event "${values.title}" has been saved.`,
      });
      router.push("/admin/events");
      router.refresh();
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "An unknown error occurred.";
      await logClientError(
        event
          ? `Failed to update event: ${values.title}`
          : `Failed to create event: ${values.title}`,
        error,
        "EventForm",
        user?.email || "unknown"
      );
      toast({
        variant: "destructive",
        title: "Something went wrong.",
        description: errorMessage,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const highlightCount = wHighlights?.length || 0;

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        {/* Top legend bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.06] bg-white/[0.02] px-4 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-4 text-white/55">
            <span className="inline-flex items-center gap-1.5">
              <span className="font-bold text-rose-400">*</span>
              <span>Required field</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <OptionalPill />
              <span>Can be skipped or added later</span>
            </span>
          </div>
          <div className="inline-flex items-center gap-2 text-xs font-medium">
            {allRequiredDone ? (
              <span className="inline-flex items-center gap-1.5 text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Ready to save ({completedRequired}/{requiredChecks.length})
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-amber-300">
                <AlertCircle className="h-3.5 w-3.5" />
                {completedRequired}/{requiredChecks.length} required completed
              </span>
            )}
          </div>
        </div>

        {/* Two-column layout: Left = content & program, Right = media, registration & publish */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* ══════════════ LEFT COLUMN ══════════════ */}
          <div className="lg:col-span-7 xl:col-span-8 space-y-6">
            {/* 1. Basic Details */}
            <SectionCard
              icon={FileText}
              title="Basic Details"
              description="Core information shown on the event page and listings."
              badge="required"
            >
              <div className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-2">
                    <FormField
                      control={form.control}
                      name="title"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-medium text-white/80">
                            Event Title
                            <RequiredMark />
                          </FormLabel>
                          <FormControl>
                            <Input
                              placeholder="e.g., AI Hack 2027"
                              className={fieldInputClass}
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={form.control}
                    name="category"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-xs font-medium text-white/80">
                          Category
                          <RequiredMark />
                        </FormLabel>
                        <FormControl>
                          <select
                            {...field}
                            className="flex h-10 w-full rounded-xl border border-white/10 bg-[#050507] px-3.5 py-2 text-sm text-white focus-visible:outline-none focus-visible:border-[#4285F4]/60 focus-visible:ring-1 focus-visible:ring-[#4285F4]/40 transition-all"
                          >
                            {EVENT_CATEGORIES.map((cat) => (
                              <option
                                key={cat}
                                value={cat}
                                className="bg-[#0B0B0D] text-white"
                              >
                                {cat}
                              </option>
                            ))}
                          </select>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-xs font-medium text-white/80">
                        Description
                        <RequiredMark />
                      </FormLabel>
                      <FormControl>
                        <InputGroup className="rounded-xl border-white/10 bg-[#050507] focus-within:border-[#4285F4]/60 focus-within:ring-1 focus-within:ring-[#4285F4]/40">
                          <InputGroupTextarea
                            placeholder="What will attendees learn, build, or experience? Include key highlights."
                            className="min-h-32 text-sm text-white focus-visible:ring-0 placeholder:text-white/25"
                            {...field}
                          />
                          <InputGroupAddon
                            align="block-end"
                            className="border-t border-white/[0.06] bg-white/[0.02]"
                          >
                            <InputGroupText className="text-[11px] text-white/40 tabular-nums">
                              {(field.value || "").length} chars · min 10
                            </InputGroupText>
                          </InputGroupAddon>
                        </InputGroup>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </SectionCard>

            {/* 2. Schedule & Location */}
            <SectionCard
              icon={MapPin}
              title="Schedule & Location"
              description="When and where the event takes place."
              badge="required"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <FormField
                  control={form.control}
                  name="date"
                  render={({ field }) => (
                    <FormItem className="flex flex-col">
                      <FormLabel className="text-xs font-medium text-white/80">
                        Event Date
                        <RequiredMark />
                      </FormLabel>
                      <Popover>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button
                              variant="outline"
                              className={cn(
                                "h-10 w-full justify-start rounded-xl border border-white/10 bg-[#050507] px-3.5 text-left text-sm font-normal text-white hover:bg-white/[0.04] hover:border-white/20",
                                !field.value && "text-white/30"
                              )}
                            >
                              <CalendarIcon className="mr-2 h-4 w-4 text-white/40 shrink-0" />
                              <span className="truncate">
                                {field.value
                                  ? format(field.value, "PPP")
                                  : "Pick a date"}
                              </span>
                            </Button>
                          </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <Calendar
                            mode="single"
                            selected={field.value}
                            onSelect={field.onChange}
                            initialFocus
                          />
                        </PopoverContent>
                      </Popover>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="time"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-xs font-medium text-white/80">
                        Time
                        <RequiredMark />
                      </FormLabel>
                      <FormControl>
                        <Input
                          placeholder="e.g., 10:00 AM - 1:00 PM"
                          className={fieldInputClass}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="venue"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-xs font-medium text-white/80">
                        Venue / Location
                        <RequiredMark />
                      </FormLabel>
                      <FormControl>
                        <Input
                          placeholder="e.g., SVEC Auditorium"
                          className={fieldInputClass}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </SectionCard>

            {/* 3. Speakers */}
            <SectionCard
              icon={Users}
              title="Speakers & Hosts"
              description="Showcase guests, mentors, or hosts leading this session."
              badge="optional"
            >
              <div className="space-y-3">
                {speakerFields.length === 0 ? (
                  <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-white/10 bg-white/[0.015] py-6 px-4 text-center">
                    <p className="text-xs text-white/45">
                      No speakers added yet.
                    </p>
                  </div>
                ) : (
                  speakerFields.map((item, index) => (
                    <div
                      key={item.id}
                      className="relative rounded-xl border border-white/[0.08] bg-white/[0.02] p-4"
                    >
                      <button
                        type="button"
                        onClick={() => removeSpeaker(index)}
                        aria-label={`Remove speaker ${index + 1}`}
                        className="absolute right-3 top-3 flex h-7 w-7 items-center justify-center rounded-lg text-white/35 hover:bg-rose-500/15 hover:text-rose-400 transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pr-8">
                        <FormField
                          control={form.control}
                          name={`speakers.${index}.name`}
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel className="text-xs text-white/70">
                                Name
                                <RequiredMark />
                              </FormLabel>
                              <FormControl>
                                <Input
                                  placeholder="e.g., Jane Doe"
                                  className={fieldInputClass}
                                  {...field}
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={form.control}
                          name={`speakers.${index}.title`}
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel className="text-xs text-white/70">
                                Role / Title
                                <RequiredMark />
                              </FormLabel>
                              <FormControl>
                                <Input
                                  placeholder="e.g., AI Lead"
                                  className={fieldInputClass}
                                  {...field}
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={form.control}
                          name={`speakers.${index}.image`}
                          render={({ field: { onChange, value, ...rest } }) => (
                            <FormItem>
                              <FormLabel className="text-xs text-white/70 flex items-center gap-1.5">
                                Photo
                                <OptionalPill />
                              </FormLabel>
                              <div className="flex items-center gap-2.5">
                                {item.existingImageUrl && !value?.[0] && (
                                  <Image
                                    src={item.existingImageUrl}
                                    alt="Current speaker"
                                    width={36}
                                    height={36}
                                    className="h-9 w-9 shrink-0 rounded-full object-cover border border-white/10"
                                  />
                                )}
                                <FormControl>
                                  <Input
                                    type="file"
                                    accept="image/*"
                                    onChange={(e) => onChange(e.target.files)}
                                    className="h-10 cursor-pointer rounded-xl border-white/10 bg-[#050507] text-xs text-white/70 file:mr-2 file:rounded-lg file:border-0 file:bg-white/10 file:px-2.5 file:py-1 file:text-[11px] file:font-medium file:text-white"
                                    {...rest}
                                  />
                                </FormControl>
                              </div>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>
                    </div>
                  ))
                )}

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="rounded-xl border-white/10 bg-white/[0.03] text-xs text-white/80 hover:bg-white/[0.07] hover:text-white"
                  onClick={() =>
                    appendSpeaker({
                      name: "",
                      title: "",
                      image: undefined,
                      id: `${uniqueId}-speaker-${speakerFields.length}`,
                    })
                  }
                >
                  <Plus className="mr-1.5 h-3.5 w-3.5" />
                  Add Speaker
                </Button>
              </div>
            </SectionCard>

            {/* 4. Event Timeline */}
            <SectionCard
              icon={Clock}
              title="Event Timeline"
              description="Optional agenda or session breakdown."
              badge="optional"
            >
              <div className="space-y-3">
                {timelineFields.length === 0 ? (
                  <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-white/10 bg-white/[0.015] py-6 px-4 text-center">
                    <p className="text-xs text-white/45">
                      No timeline entries yet.
                    </p>
                  </div>
                ) : (
                  timelineFields.map((item, index) => (
                    <div
                      key={item.id}
                      className="flex flex-col sm:flex-row items-start sm:items-end gap-3 rounded-xl border border-white/[0.08] bg-white/[0.02] p-3.5"
                    >
                      <div className="w-full sm:w-40 shrink-0">
                        <FormField
                          control={form.control}
                          name={`timeline.${index}.time`}
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel className="text-xs text-white/70">
                                Time
                                <RequiredMark />
                              </FormLabel>
                              <FormControl>
                                <Input
                                  placeholder="10:00 AM"
                                  className={fieldInputClass}
                                  {...field}
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>
                      <div className="w-full flex-1">
                        <FormField
                          control={form.control}
                          name={`timeline.${index}.description`}
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel className="text-xs text-white/70">
                                Activity
                                <RequiredMark />
                              </FormLabel>
                              <FormControl>
                                <Input
                                  placeholder="e.g., Opening Keynote & Problem Reveal"
                                  className={fieldInputClass}
                                  {...field}
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => removeTimeline(index)}
                        aria-label={`Remove timeline entry ${index + 1}`}
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/[0.06] text-white/35 hover:border-rose-500/30 hover:bg-rose-500/10 hover:text-rose-400 transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))
                )}

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="rounded-xl border-white/10 bg-white/[0.03] text-xs text-white/80 hover:bg-white/[0.07] hover:text-white"
                  onClick={() => appendTimeline({ time: "", description: "" })}
                >
                  <Plus className="mr-1.5 h-3.5 w-3.5" />
                  Add Timeline Entry
                </Button>
              </div>
            </SectionCard>

            {/* 5. Links */}
            <SectionCard
              icon={Link2}
              title="External Links"
              description="Sent automatically in confirmation, reminder, and feedback emails."
              badge="optional"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="eventLink"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-xs font-medium text-white/80 flex items-center gap-1.5">
                        Event / Group Link
                        <OptionalPill />
                      </FormLabel>
                      <FormControl>
                        <Input
                          placeholder="https://chat.whatsapp.com/..."
                          className={fieldInputClass}
                          {...field}
                        />
                      </FormControl>
                      <FormDescription className="text-[11px] text-white/40">
                        WhatsApp, Meet, or Discord link for registered attendees.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="feedbackLink"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-xs font-medium text-white/80 flex items-center gap-1.5">
                        Feedback Form Link
                        <OptionalPill />
                      </FormLabel>
                      <FormControl>
                        <Input
                          placeholder="https://forms.gle/..."
                          className={fieldInputClass}
                          {...field}
                        />
                      </FormControl>
                      <FormDescription className="text-[11px] text-white/40">
                        Sent in post-event feedback emails.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </SectionCard>
          </div>

          {/* ══════════════ RIGHT COLUMN (STICKY) ══════════════ */}
          <div className="lg:col-span-5 xl:col-span-4 space-y-6 lg:sticky lg:top-24">
            {/* 1. Publish & Actions */}
            <SectionCard
              icon={Sparkles}
              title="Publish"
              description="Control visibility and save this event."
            >
              <div className="space-y-4">
                {/* Required checklist pills */}
                <div className="grid grid-cols-2 gap-1.5">
                  {requiredChecks.map((check) => (
                    <div
                      key={check.label}
                      className={cn(
                        "flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors",
                        check.done
                          ? "border-emerald-500/20 bg-emerald-500/[0.08] text-emerald-300"
                          : "border-white/[0.06] bg-white/[0.02] text-white/40"
                      )}
                    >
                      <CheckCircle2
                        className={cn(
                          "h-3 w-3 shrink-0",
                          check.done ? "text-emerald-400" : "text-white/25"
                        )}
                      />
                      {check.label}
                    </div>
                  ))}
                </div>

                <div className="space-y-2.5 pt-1">
                  <FormField
                    control={form.control}
                    name="registrationOpen"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center justify-between rounded-xl border border-white/[0.08] bg-[#050507] px-3.5 py-3 space-y-0">
                        <div className="space-y-0.5 pr-3">
                          <FormLabel className="text-xs font-semibold text-white/85">
                            Open Registrations
                          </FormLabel>
                          <p className="text-[11px] text-white/40">
                            {wRegOpen
                              ? "Students can register now."
                              : "Registration is currently closed."}
                          </p>
                        </div>
                        <FormControl>
                          <Switch
                            checked={field.value}
                            onCheckedChange={field.onChange}
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />

                  {!event && (
                    <div className="flex flex-row items-center justify-between rounded-xl border border-white/[0.08] bg-[#050507] px-3.5 py-3">
                      <div className="space-y-0.5 pr-3">
                        <p className="text-xs font-semibold text-white/85 flex items-center gap-1.5">
                          <Bell className="h-3 w-3 text-[#4285F4]" />
                          Notify Users
                        </p>
                        <p className="text-[11px] text-white/40">
                          Email registered users when created.
                        </p>
                      </div>
                      <Switch
                        checked={notifyUsers}
                        onCheckedChange={setNotifyUsers}
                      />
                    </div>
                  )}
                </div>

                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="h-11 w-full rounded-xl bg-[#4285F4] text-sm font-semibold text-white hover:bg-[#3367D6] transition-all shadow-[0_0_24px_rgba(66,133,244,0.2)]"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Saving...
                    </>
                  ) : event ? (
                    "Update Event"
                  ) : (
                    "Create Event"
                  )}
                </Button>
              </div>
            </SectionCard>

            {/* 2. Registration & Pricing */}
            <SectionCard
              icon={Ticket}
              title="Registration & Pricing"
              description="Deadline, capacity, and ticket fee."
              badge="optional"
            >
              <div className="space-y-4">
                <FormField
                  control={form.control}
                  name="registrationDeadline"
                  render={({ field }) => (
                    <FormItem className="flex flex-col">
                      <FormLabel className="text-xs font-medium text-white/80 flex items-center gap-1.5">
                        Registration Deadline
                        <OptionalPill />
                      </FormLabel>
                      <div className="flex gap-2">
                        <Popover>
                          <PopoverTrigger asChild>
                            <FormControl>
                              <Button
                                variant="outline"
                                className={cn(
                                  "h-10 flex-1 justify-start rounded-xl border border-white/10 bg-[#050507] px-3.5 text-left text-sm font-normal text-white hover:bg-white/[0.04] hover:border-white/20",
                                  !field.value && "text-white/30"
                                )}
                              >
                                <CalendarIcon className="mr-2 h-4 w-4 text-white/40 shrink-0" />
                                <span className="truncate">
                                  {field.value
                                    ? format(field.value, "PPP")
                                    : "No deadline"}
                                </span>
                              </Button>
                            </FormControl>
                          </PopoverTrigger>
                          <PopoverContent className="w-auto p-0" align="start">
                            <Calendar
                              mode="single"
                              selected={field.value}
                              onSelect={field.onChange}
                              initialFocus
                            />
                          </PopoverContent>
                        </Popover>
                        {field.value && (
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            onClick={() => field.onChange(undefined)}
                            aria-label="Clear deadline"
                            className="h-10 w-10 shrink-0 rounded-xl border-white/10 bg-[#050507] text-white/45 hover:text-rose-400"
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-2 gap-3">
                  <FormField
                    control={form.control}
                    name="registrationLimit"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-xs font-medium text-white/80">
                          Capacity
                        </FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            min={0}
                            placeholder="0 = unlimited"
                            className={fieldInputClass}
                            {...field}
                          />
                        </FormControl>
                        <FormDescription className="text-[11px] text-white/40">
                          0 = unlimited
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="registrationFee"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-xs font-medium text-white/80">
                          Fee (INR)
                        </FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            min={0}
                            placeholder="0 = free"
                            className={fieldInputClass}
                            {...field}
                          />
                        </FormControl>
                        <FormDescription className="text-[11px] text-white/40">
                          {Number(wRegFee) > 0 ? `₹${wRegFee} paid` : "Free event"}
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </div>
            </SectionCard>

            {/* 3. Seat Limits */}
            <SectionCard
              icon={SlidersHorizontal}
              title="Seat Limits"
              description="Cap registrations per branch or year."
              badge="optional"
            >
              <div className="space-y-4">
                <div className="flex flex-row items-center justify-between rounded-xl border border-white/[0.08] bg-[#050507] px-3.5 py-3">
                  <div className="space-y-0.5 pr-3">
                    <p className="text-xs font-semibold text-white/85">
                      Enable Branch / Year Caps
                    </p>
                    <p className="text-[11px] text-white/40">
                      Leave any box blank for no cap.
                    </p>
                  </div>
                  <Switch
                    checked={seatLimitsEnabled}
                    onCheckedChange={setSeatLimitsEnabled}
                  />
                </div>

                {seatLimitsEnabled && (
                  <div className="space-y-4 pt-1">
                    <div>
                      <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-white/50">
                        Branches
                      </p>
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2">
                        {branches.map((b) => (
                          <div
                            key={b}
                            className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.06] bg-white/[0.02] px-2.5 py-1.5"
                          >
                            <label className="text-[11px] font-semibold text-white/60">
                              {b}
                            </label>
                            <Input
                              type="number"
                              min="0"
                              placeholder="—"
                              value={branchLimits[b]}
                              onChange={(e) =>
                                setBranchLimits((prev) => ({
                                  ...prev,
                                  [b]: e.target.value,
                                }))
                              }
                              className="h-7 w-16 rounded-md border-white/10 bg-[#050507] px-2 text-right text-xs tabular-nums"
                            />
                          </div>
                        ))}
                      </div>
                    </div>

                    <div>
                      <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-white/50">
                        Years
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        {years.map((y) => (
                          <div
                            key={y}
                            className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.06] bg-white/[0.02] px-2.5 py-1.5"
                          >
                            <label className="text-[11px] font-semibold text-white/60">
                              {y} Yr
                            </label>
                            <Input
                              type="number"
                              min="0"
                              placeholder="—"
                              value={yearLimits[y]}
                              onChange={(e) =>
                                setYearLimits((prev) => ({
                                  ...prev,
                                  [y]: e.target.value,
                                }))
                              }
                              className="h-7 w-16 rounded-md border-white/10 bg-[#050507] px-2 text-right text-xs tabular-nums"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </SectionCard>

            {/* 4. Media Assets */}
            <SectionCard
              icon={ImageIcon}
              title="Media & Gallery"
              description="Banner, card thumbnail, and highlight photos."
              badge="optional"
            >
              <div className="space-y-4">
                <FormField
                  control={form.control}
                  name="bannerImage"
                  render={({ field: { onChange, value } }) => (
                    <FormItem>
                      <ImageUploadTile
                        id={`${uniqueId}-banner`}
                        label="Banner Image"
                        hint="16:9 ratio recommended"
                        aspectClass="aspect-[16/9]"
                        fileList={value}
                        existingUrl={event?.bannerImage}
                        onChange={onChange}
                        onClear={() => onChange(undefined)}
                      />
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="listImage"
                  render={({ field: { onChange, value } }) => (
                    <FormItem>
                      <ImageUploadTile
                        id={`${uniqueId}-list`}
                        label="List / Card Image"
                        hint="4:3 ratio recommended"
                        aspectClass="aspect-[4/3]"
                        fileList={value}
                        existingUrl={event?.listImage}
                        onChange={onChange}
                        onClear={() => onChange(undefined)}
                      />
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="highlightImages"
                  render={({ field: { onChange, value, ...rest } }) => (
                    <FormItem>
                      <FormLabel className="text-xs font-medium text-white/80 flex items-center gap-2">
                        Gallery Photos
                        <OptionalPill label="Multiple" />
                      </FormLabel>
                      <label
                        htmlFor={`${uniqueId}-gallery`}
                        className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-dashed border-white/15 bg-white/[0.02] px-3.5 py-3 transition-colors hover:border-[#4285F4]/50 hover:bg-[#4285F4]/[0.04]"
                      >
                        <div className="flex items-center gap-2.5">
                          <Images className="h-4 w-4 text-white/45" />
                          <span className="text-xs text-white/70">
                            {highlightCount > 0
                              ? `${highlightCount} photo${highlightCount === 1 ? "" : "s"} selected`
                              : "Select gallery images"}
                          </span>
                        </div>
                        <span className="text-[11px] font-medium text-[#4285F4]">
                          Browse
                        </span>
                      </label>
                      <input
                        id={`${uniqueId}-gallery`}
                        type="file"
                        accept="image/*"
                        multiple
                        className="sr-only"
                        onChange={(e) => onChange(e.target.files)}
                        {...rest}
                      />
                      {event?.highlightImages &&
                        event.highlightImages.length > 0 &&
                        highlightCount === 0 && (
                          <p className="text-[11px] text-white/40">
                            Current gallery has {event.highlightImages.length}{" "}
                            images. Uploading new images will replace them.
                          </p>
                        )}
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </SectionCard>
          </div>
        </div>
      </form>
    </Form>
  );
}
