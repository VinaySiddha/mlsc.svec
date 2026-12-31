'use client';

import Link from 'next/link';
import {
  ArrowLeft,
  Calendar,
  Clock,
  MapPin,
  ScanLine,
  FileSpreadsheet,
  Download,
  ChevronDown,
  Copy,
  ClipboardCheck,
  Loader2,
  Pencil,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';

interface EventRegistrationsHeaderProps {
  eventId: string;
  title: string;
  category?: string;
  registrationOpen: boolean;
  formattedDate: string;
  time?: string;
  venue?: string;
  isBusy: boolean;
  exporting: 'xlsx' | 'csv' | null;
  hasFilteredRows: boolean;
  onOpenScanner: () => void;
  onExportXlsx: () => void;
  onExportCsv: () => void;
  onCopyEmails: (filteredOnly: boolean) => void;
}

export function EventRegistrationsHeader({
  eventId,
  title,
  category,
  registrationOpen,
  formattedDate,
  time,
  venue,
  isBusy,
  exporting,
  hasFilteredRows,
  onOpenScanner,
  onExportXlsx,
  onExportCsv,
  onCopyEmails,
}: EventRegistrationsHeaderProps) {
  return (
    <div className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-5 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
      <div className="space-y-2 min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/events/registrations"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-white/45 hover:text-white transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Registrations Hub
          </Link>
          <span className="text-white/20">/</span>
          <Badge
            variant="outline"
            className={cn(
              'rounded-full text-[10px] font-semibold uppercase tracking-wider px-2.5 py-0',
              registrationOpen
                ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-400'
                : 'border-white/10 bg-white/[0.04] text-white/50'
            )}
          >
            {registrationOpen ? 'Open' : 'Closed'}
          </Badge>
          {category && (
            <span className="rounded-full border border-white/[0.08] bg-white/[0.04] px-2 py-0 text-[10px] font-medium text-white/60">
              {category}
            </span>
          )}
        </div>

        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white truncate">
          {title}
        </h1>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-white/50">
          {formattedDate && (
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-[#4285F4]" />
              {formattedDate}
            </span>
          )}
          {time && (
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-emerald-400" />
              {time}
            </span>
          )}
          {venue && (
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-rose-400" />
              {venue}
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <Button
          onClick={onOpenScanner}
          className="h-9 rounded-xl bg-emerald-600 px-3.5 text-xs font-semibold text-white hover:bg-emerald-500"
        >
          <ScanLine className="mr-1.5 h-3.5 w-3.5" />
          Scan QR
        </Button>

        {/* Export Split Dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              disabled={isBusy || exporting !== null}
              className="h-9 rounded-xl border-white/10 bg-white/[0.04] px-3.5 text-xs font-semibold text-white hover:bg-white/[0.08]"
            >
              {exporting ? (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin text-emerald-400" />
              ) : (
                <FileSpreadsheet className="mr-1.5 h-3.5 w-3.5 text-emerald-400" />
              )}
              Export
              <ChevronDown className="ml-1.5 h-3.5 w-3.5 text-white/45" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="w-56 rounded-xl border-white/10 bg-[#0B0B0D] text-white/85 p-1.5"
          >
            <DropdownMenuLabel className="text-[10px] font-semibold uppercase tracking-wider text-white/40 px-2 py-1.5">
              Downloads
            </DropdownMenuLabel>
            <DropdownMenuItem onClick={onExportXlsx} className="cursor-pointer rounded-lg text-xs gap-2">
              <FileSpreadsheet className="h-4 w-4 text-emerald-400" />
              Excel Workbook (.xlsx, 2 sheets)
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onExportCsv} className="cursor-pointer rounded-lg text-xs gap-2">
              <Download className="h-4 w-4 text-blue-400" />
              Raw CSV (.csv)
            </DropdownMenuItem>
            <DropdownMenuSeparator className="bg-white/[0.08]" />
            <DropdownMenuLabel className="text-[10px] font-semibold uppercase tracking-wider text-white/40 px-2 py-1.5">
              Clipboard
            </DropdownMenuLabel>
            <DropdownMenuItem onClick={() => onCopyEmails(false)} className="cursor-pointer rounded-lg text-xs gap-2">
              <Copy className="h-4 w-4 text-white/60" />
              Copy All Emails
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => onCopyEmails(true)}
              disabled={!hasFilteredRows}
              className="cursor-pointer rounded-lg text-xs gap-2"
            >
              <ClipboardCheck className="h-4 w-4 text-indigo-400" />
              Copy Filtered Emails
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <Button
          asChild
          variant="outline"
          size="icon"
          title="Edit Event"
          className="h-9 w-9 rounded-xl border-white/10 bg-white/[0.04] text-white/65 hover:bg-white/[0.08] hover:text-white"
        >
          <Link href={`/admin/events/edit/${eventId}`}>
            <Pencil className="h-3.5 w-3.5" />
            <span className="sr-only">Edit Event</span>
          </Link>
        </Button>
      </div>
    </div>
  );
}
