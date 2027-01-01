'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import papaparse from 'papaparse';
import { Upload, Loader2, Download, Users, Mail } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { bulkImportTeamMembers } from '@/lib/go-client/team';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';

interface ParsedMember {
  name: string;
  email: string;
  role?: string;
  categoryName?: string;
  subDomain?: string;
}

export function TeamBulkImportDialog({ defaultChapter = '4.0' }: { defaultChapter?: string }) {
  const [open, setOpen] = useState(false);
  const [chapter, setChapter] = useState(defaultChapter);
  const [rawText, setRawText] = useState('');
  const [sendEmails, setSendEmails] = useState(true);
  const [isImporting, setIsImporting] = useState(false);
  const { toast } = useToast();
  const router = useRouter();

  const parseMembers = (text: string): ParsedMember[] => {
    const trimmed = text.trim();
    if (!trimmed) return [];
    const hasHeader = /^name\s*,/i.test(trimmed.split(/\r?\n/)[0] || '');
    const result = papaparse.parse<any>(trimmed, {
      header: hasHeader,
      skipEmptyLines: true,
    });
    const out: ParsedMember[] = [];
    for (const row of result.data || []) {
      if (hasHeader) {
        const name = String(row.name || row.Name || '').trim();
        const email = String(row.email || row.Email || '').trim();
        if (!name || !email) continue;
        out.push({
          name,
          email,
          role: String(row.role || row.Role || 'Member').trim(),
          categoryName: String(row.categoryName || row.category || row.Category || '').trim(),
          subDomain: String(row.subDomain || row.wing || row.Wing || row.domain || '').trim(),
        });
      } else if (Array.isArray(row)) {
        const name = String(row[0] || '').trim();
        const email = String(row[1] || '').trim();
        if (!name || !email) continue;
        out.push({
          name,
          email,
          role: String(row[2] || 'Member').trim(),
          subDomain: String(row[3] || '').trim(),
          categoryName: String(row[4] || '').trim(),
        });
      }
    }
    return out;
  };

  const parsedMembers = parseMembers(rawText);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setRawText(text);
  };

  const handleDownloadSample = () => {
    const sample =
      'name,email,role,wing,category\n' +
      'Aarav Sharma,aarav@example.com,Tech Lead,Web & App Dev,Technical Team\n' +
      'Priya Rao,priya@example.com,Designer,Creativity,Non-Technical Team\n';
    const blob = new Blob([sample], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'mlsc-team-import-template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = async () => {
    if (parsedMembers.length === 0) {
      toast({
        variant: 'destructive',
        title: 'No valid rows found',
        description: 'Upload a CSV or paste rows formatted as: name,email,role,wing,category',
      });
      return;
    }
    setIsImporting(true);
    try {
      const res = await bulkImportTeamMembers({
        chapter: chapter.trim() || '4.0',
        sendEmails,
        members: parsedMembers,
      });
      if ('error' in res && res.error) {
        throw new Error(res.error);
      }
      const imported = 'imported' in res ? res.imported : 0;
      const emailed = 'emailed' in res ? res.emailed : 0;
      toast({
        title: 'Team Imported!',
        description: sendEmails
          ? `Added ${imported} member(s) to Chapter ${chapter} and sent ${emailed} onboarding email(s).`
          : `Added ${imported} pending member(s) to Chapter ${chapter}. You can send invites anytime from the table.`,
      });
      setRawText('');
      setOpen(false);
      router.refresh();
    } catch (err: any) {
      toast({
        variant: 'destructive',
        title: 'Import Failed',
        description: err?.message || 'Could not import team members.',
      });
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          className="h-9 rounded-xl px-4 bg-[#0B0B0D] border-white/10 text-xs font-semibold text-white/85 hover:bg-white/[0.06]"
        >
          <Upload className="mr-2 h-4 w-4 text-[#4285F4]" />
          Bulk Import CSV
        </Button>
      </DialogTrigger>
      <DialogContent className="bg-[#0B0B0D] border-white/10 text-white sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            <Users className="h-5 w-5 text-[#4285F4]" />
            Bulk Import Team Members
          </DialogTitle>
          <DialogDescription className="text-white/50 text-xs">
            Import multiple members into a chapter at once. Each member gets a unique onboarding link to set their role, wing, photo, LinkedIn, and Digital ID.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="flex items-end justify-between gap-3">
            <div className="space-y-1.5 flex-1">
              <Label htmlFor="import-chapter" className="text-xs text-white/70">
                Target Chapter
              </Label>
              <Input
                id="import-chapter"
                value={chapter}
                onChange={(e) => setChapter(e.target.value)}
                placeholder="4.0"
                className="bg-black/40 border-white/10 h-9 text-sm"
              />
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleDownloadSample}
              className="h-9 border-white/10 bg-white/[0.03] text-xs"
            >
              <Download className="mr-1.5 h-3.5 w-3.5" />
              Sample CSV
            </Button>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="import-csv-file" className="text-xs text-white/70">
              Upload CSV File (optional)
            </Label>
            <Input
              id="import-csv-file"
              type="file"
              accept=".csv,text/csv"
              onChange={handleFileUpload}
              className="bg-black/40 border-white/10 text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="import-csv-text" className="text-xs text-white/70">
                Or Paste CSV Rows
              </Label>
              <span className="text-[11px] text-[#669DF6] font-medium">
                {parsedMembers.length} valid member(s) detected
              </span>
            </div>
            <Textarea
              id="import-csv-text"
              rows={5}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder={'name,email,role,wing,category\nAarav Sharma,aarav@example.com,Tech Lead,Web & App Dev,Technical Team'}
              className="bg-black/40 border-white/10 font-mono text-xs"
            />
          </div>

          <div className="flex items-center justify-between rounded-xl border border-white/[0.08] bg-white/[0.02] p-3.5">
            <div className="space-y-0.5 pr-4">
              <Label htmlFor="send-onboarding-emails" className="text-xs font-semibold flex items-center gap-1.5 cursor-pointer">
                <Mail className="h-3.5 w-3.5 text-[#4285F4]" />
                Send onboarding emails now
              </Label>
              <p className="text-[11px] text-white/45">
                Automatically emails each imported member their personal onboarding form link.
              </p>
            </div>
            <Switch
              id="send-onboarding-emails"
              checked={sendEmails}
              onCheckedChange={setSendEmails}
            />
          </div>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="ghost"
            onClick={() => setOpen(false)}
            disabled={isImporting}
            className="text-xs"
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleImport}
            disabled={isImporting || parsedMembers.length === 0}
            className="bg-[#4285F4] hover:bg-[#3367D6] text-white text-xs font-semibold"
          >
            {isImporting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Importing...
              </>
            ) : (
              `Import ${parsedMembers.length || ''} Member${parsedMembers.length === 1 ? '' : 's'}`
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
