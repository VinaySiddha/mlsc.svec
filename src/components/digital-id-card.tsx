
'use client';

import React, { useRef, useState } from 'react';
import { Card, CardContent } from './ui/card';
import { MLSCLogo } from './icons';
import { Button } from './ui/button';
import { Check, Copy, Download, Loader2, Share2 } from 'lucide-react';
import { toPng } from 'html-to-image';
import { Image } from './image';

interface DigitalIdCardProps {
  member?: {
    id?: string;
    name: string;
    role: string;
    chapter?: string;
    subDomain?: string;
    image?: string;
  };
  name?: string;
  referenceId?: string;
}

export function DigitalIdCard({ member, name, referenceId }: DigitalIdCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const [copied, setCopied] = useState(false);

  const displayName = member?.name || name || 'Applicant';
  const displayRole = member?.role || (referenceId ? `Ref: ${referenceId}` : 'Member');
  const displayChapter = member?.chapter || '4.0';
  const displayWing = member?.subDomain || '';
  const displayImage =
    member?.image ||
    `https://ui-avatars.com/api/?name=${encodeURIComponent(displayName)}&background=0078D4&color=fff&size=128`;

  const verifyUrl =
    member?.id
      ? `https://mlscsvec.com/id/${encodeURIComponent(member.id)}`
      : typeof window !== 'undefined'
      ? window.location.href
      : 'https://mlscsvec.com/team';

  const linkedInShareUrl = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(verifyUrl)}`;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(verifyUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  };

  const handleDownload = async () => {
    if (!cardRef.current) return;

    setIsDownloading(true);
    try {
      const dataUrl = await toPng(cardRef.current, {
        cacheBust: true,
        quality: 1.0,
        pixelRatio: 2,
      });
      const link = document.createElement('a');
      link.download = `MLSC_ID_Card_${displayName.replace(/\s+/g, '_')}.png`;
      link.href = dataUrl;
      link.click();
    } catch (err) {
      console.error('Failed to download image', err);
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div ref={cardRef}>
        <Card className="w-full max-w-sm mx-auto bg-gradient-to-br from-slate-900 to-slate-800 text-white shadow-2xl border-blue-700/50 overflow-hidden">
          <div className="p-4 bg-white/5 backdrop-blur-sm">
            <div className="flex items-center gap-3">
              <MLSCLogo className="h-12 w-12" />
              <div className="text-left">
                <h2 className="text-lg font-bold tracking-wider">MLSC SVEC</h2>
                <p className="text-xs text-blue-200/80">Microsoft Learn Student Chapter</p>
              </div>
            </div>
          </div>

          <CardContent className="p-6 pt-4">
            <div className="flex flex-col items-center text-center space-y-4">
              <div className="relative mt-[-40px] border-4 border-blue-500/50 rounded-full p-1 shadow-lg">
                <Image
                  src={displayImage}
                  alt={`Photo of ${displayName}`}
                  width={128}
                  height={128}
                  className="rounded-full object-cover bg-gray-700"
                  style={{ height: 'auto' }}
                  data-ai-hint="person portrait"
                />
              </div>

              <div className="space-y-1.5">
                <p className="text-2xl font-bold tracking-wide">{displayName}</p>
                <p className="font-mono text-sm text-blue-300 bg-white/10 px-3 py-1 rounded-full break-all">
                  {displayRole}
                </p>
                {displayWing && (
                  <p className="text-[11px] font-semibold uppercase tracking-widest text-white/60">
                    {displayWing}
                  </p>
                )}
              </div>

              <div className="w-full pt-2 text-center border-t border-white/10">
                <p className="text-xs font-bold tracking-widest text-blue-300 uppercase">
                  MLSC CHAPTER {displayChapter} · VERIFIED MEMBER
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <Button onClick={handleDownload} className="w-full" variant="secondary" disabled={isDownloading}>
          {isDownloading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
          Download ID
        </Button>
        <Button asChild className="w-full bg-[#0A66C2] hover:bg-[#004182] text-white">
          <a href={linkedInShareUrl} target="_blank" rel="noopener noreferrer">
            <Share2 className="mr-2 h-4 w-4" />
            Share on LinkedIn
          </a>
        </Button>
      </div>
      <Button onClick={handleCopyLink} variant="outline" className="w-full border-white/10 text-xs">
        {copied ? <Check className="mr-2 h-3.5 w-3.5 text-emerald-400" /> : <Copy className="mr-2 h-3.5 w-3.5" />}
        {copied ? 'Verification Link Copied!' : 'Copy Shareable ID Link'}
      </Button>
    </div>
  );
}
