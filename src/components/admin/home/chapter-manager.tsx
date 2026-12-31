"use client";

import { useState, useEffect } from "react";
import { db } from "@/lib/firebase";
import { collection, onSnapshot, addDoc, deleteDoc, doc, query, orderBy, serverTimestamp } from "firebase/firestore";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { InputGroup, InputGroupAddon, InputGroupText, InputGroupTextarea } from "@/components/ui/input-group";
import { Label } from "@/components/ui/label";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Layers, Loader2, Trash2, Plus, X, FileText } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { revalidateHomePageData } from "@/app/home-actions";
import { BentoPagination, usePagination } from "@/components/ui/bento-pagination";

interface ChapterCard {
    title: string;
    content: string;
}

interface Chapter {
    id: string;
    name: string;
    description: string;
    cards: ChapterCard[];
    createdAt: any;
}

export function ChapterManager() {
    const [chapters, setChapters] = useState<Chapter[]>([]);
    const [initialLoading, setInitialLoading] = useState(true);
    const [loading, setLoading] = useState(false);
    const [deleteTarget, setDeleteTarget] = useState<Chapter | null>(null);

    // New Chapter State
    const [name, setName] = useState("");
    const [description, setDescription] = useState("");
    const [currentCards, setCurrentCards] = useState<ChapterCard[]>([]);

    // Temp Card State
    const [cardTitle, setCardTitle] = useState("");
    const [cardContent, setCardContent] = useState("");

    useEffect(() => {
        console.log("[ChapterManager] Setting up Firestore listener for home_chapters");

        try {
            const q = query(collection(db, "home_chapters"), orderBy("createdAt", "desc"));
            const unsubscribe = onSnapshot(q, (snapshot) => {
                console.log("[ChapterManager] Successfully received data:", snapshot.docs.length, "documents");
                const data = snapshot.docs.map((doc) => ({
                    id: doc.id,
                    ...doc.data(),
                })) as Chapter[];
                setChapters(data);
                setInitialLoading(false);
            }, (error: any) => {
                console.error("[ChapterManager] Firestore error details:", {
                    code: error.code,
                    message: error.message,
                    customData: error.customData,
                    fullError: error
                });
                setInitialLoading(false);
                toast({
                    title: "Error",
                    description: `Failed to load chapters. Error: ${error.code} - ${error.message}`,
                    variant: "destructive",
                });
            });

            return () => unsubscribe();
        } catch (error: any) {
            console.error("[ChapterManager] Error setting up listener:", error);
            setInitialLoading(false);
            toast({
                title: "Error",
                description: "Failed to initialize data listener.",
                variant: "destructive",
            });
        }
    }, []);

    const clearForm = () => {
        setName("");
        setDescription("");
        setCurrentCards([]);
        setCardTitle("");
        setCardContent("");
    };

    const addCardToDraft = () => {
        if (!cardTitle || !cardContent) return;
        setCurrentCards([...currentCards, { title: cardTitle, content: cardContent }]);
        setCardTitle("");
        setCardContent("");
    };

    const removeCardFromDraft = (index: number) => {
        const newCards = [...currentCards];
        newCards.splice(index, 1);
        setCurrentCards(newCards);
    };

    const handleCreateChapter = async () => {
        if (!name || !description) {
            toast({
                title: "Validation Error",
                description: "Chapter name and description are required.",
                variant: "destructive",
            });
            return;
        }

        setLoading(true);
        try {
            await addDoc(collection(db, "home_chapters"), {
                name,
                description,
                cards: currentCards,
                createdAt: serverTimestamp(),
            });

            await revalidateHomePageData();

            toast({
                title: "Success",
                description: "Chapter created successfully.",
            });
            clearForm();
        } catch (error) {
            console.error("Create error:", error);
            toast({
                title: "Error",
                description: "Failed to create chapter.",
                variant: "destructive",
            });
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async (id: string) => {
        setDeleteTarget(null);
        try {
            await deleteDoc(doc(db, "home_chapters", id));
            await revalidateHomePageData();
            toast({
                title: "Success",
                description: "Chapter deleted.",
            });
        } catch (error) {
            console.error("Delete error:", error);
            toast({
                title: "Error",
                description: "Failed to delete chapter.",
                variant: "destructive",
            });
        }
    };

    const totalCards = chapters.reduce((sum, ch) => sum + (ch.cards?.length || 0), 0);
    const pagination = usePagination(chapters, 6);

    return (
        <div className="grid gap-6 lg:grid-cols-12 items-start">
            {/* Builder Panel */}
            <div className="lg:col-span-5 lg:sticky lg:top-20 rounded-2xl border border-white/[0.08] bg-[#050507] overflow-hidden">
                <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-4">
                    <div>
                        <h3 className="text-sm font-semibold text-white">Create Chapter</h3>
                        <p className="text-[11px] text-white/45 mt-0.5">Define a chapter and optional highlight cards</p>
                    </div>
                    {(name || description || currentCards.length > 0) && (
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={clearForm}
                            className="h-7 px-2 text-[11px] text-white/45 hover:text-white hover:bg-white/[0.06]"
                        >
                            Reset
                        </Button>
                    )}
                </div>

                <div className="p-5 space-y-4">
                    <div className="flex flex-col gap-2">
                        <Label htmlFor="name" className="text-xs font-medium text-white/75">
                            Chapter Name <span className="text-rose-400">*</span>
                        </Label>
                        <Input
                            id="name"
                            placeholder="e.g. Chapter 1: Origins"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            className="h-10 rounded-xl border-white/[0.1] bg-white/[0.03] text-white placeholder:text-white/30 focus-visible:ring-[#4285F4]/40"
                        />
                    </div>

                    <div className="flex flex-col gap-2">
                        <Label htmlFor="desc" className="text-xs font-medium text-white/75">
                            Description <span className="text-rose-400">*</span>
                        </Label>
                        <InputGroup className="rounded-xl bg-white/[0.03] border-white/[0.1]">
                            <InputGroupTextarea
                                id="desc"
                                placeholder="Summarize what this chapter represents..."
                                value={description}
                                onChange={(e) => setDescription(e.target.value)}
                                className="min-h-24 text-sm text-white focus-visible:ring-0 placeholder:text-white/30"
                            />
                            <InputGroupAddon align="block-end" className="border-white/[0.08] bg-white/[0.02]">
                                <InputGroupText className="text-white/40 tabular-nums text-[11px]">
                                    {(description || "").length} characters
                                </InputGroupText>
                            </InputGroupAddon>
                        </InputGroup>
                    </div>

                    {/* Nested Card Draft Builder */}
                    <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4 space-y-3">
                        <div className="flex items-center justify-between">
                            <h4 className="text-xs font-semibold text-white/80">Highlight Cards</h4>
                            <Badge
                                variant="outline"
                                className="border-white/[0.1] bg-[#0B0B0D] text-white/65 text-[10px] tabular-nums rounded-full px-2"
                            >
                                {currentCards.length} queued
                            </Badge>
                        </div>

                        <div className="space-y-2.5">
                            <Input
                                placeholder="Card title"
                                value={cardTitle}
                                onChange={(e) => setCardTitle(e.target.value)}
                                className="h-9 rounded-lg border-white/[0.1] bg-[#0B0B0D] text-sm text-white placeholder:text-white/30 focus-visible:ring-[#4285F4]/40"
                            />
                            <InputGroup className="rounded-lg bg-[#0B0B0D] border-white/[0.1]">
                                <InputGroupTextarea
                                    placeholder="Card content"
                                    value={cardContent}
                                    onChange={(e) => setCardContent(e.target.value)}
                                    className="min-h-20 text-sm text-white focus-visible:ring-0 placeholder:text-white/30"
                                />
                                <InputGroupAddon align="block-end" className="border-white/[0.08] bg-white/[0.02]">
                                    <InputGroupText className="text-white/40 tabular-nums text-[11px]">
                                        {(cardContent || "").length} characters
                                    </InputGroupText>
                                </InputGroupAddon>
                            </InputGroup>
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={addCardToDraft}
                                disabled={!cardTitle || !cardContent}
                                type="button"
                                className="w-full h-8 rounded-lg border-white/[0.1] bg-white/[0.04] text-xs text-white/85 hover:bg-white/[0.08] hover:text-white disabled:opacity-40"
                            >
                                <Plus className="mr-1.5 h-3.5 w-3.5" />
                                Add Card to Draft
                            </Button>
                        </div>

                        {currentCards.length > 0 && (
                            <div className="space-y-2 pt-2 border-t border-white/[0.06]">
                                {currentCards.map((card, idx) => (
                                    <div
                                        key={idx}
                                        className="flex justify-between items-start gap-2 rounded-lg border border-white/[0.08] bg-[#0B0B0D] p-2.5 text-sm"
                                    >
                                        <div className="min-w-0">
                                            <span className="font-medium text-white text-xs block truncate">
                                                {card.title}
                                            </span>
                                            <span className="text-[11px] text-white/50 line-clamp-2 mt-0.5 block">
                                                {card.content}
                                            </span>
                                        </div>
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            onClick={() => removeCardFromDraft(idx)}
                                            className="h-6 w-6 rounded-md text-white/45 hover:text-rose-400 hover:bg-rose-500/10 shrink-0"
                                            aria-label="Remove draft card"
                                        >
                                            <X className="h-3 w-3" />
                                        </Button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    <Button
                        className="w-full h-10 rounded-xl bg-[#4285F4] text-white hover:bg-[#3367D6]"
                        onClick={handleCreateChapter}
                        disabled={loading}
                    >
                        {loading ? (
                            <>
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                Creating Chapter...
                            </>
                        ) : (
                            <>
                                <Plus className="mr-1.5 h-4 w-4" />
                                Create Chapter
                            </>
                        )}
                    </Button>
                </div>
            </div>

            {/* Existing Chapters List */}
            <div className="lg:col-span-7 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-white">Existing Chapters</h3>
                    <div className="flex items-center gap-2">
                        <Badge
                            variant="outline"
                            className="border-white/[0.1] bg-white/[0.03] text-white/75 tabular-nums rounded-full px-2.5 text-[11px]"
                        >
                            {chapters.length} {chapters.length === 1 ? "chapter" : "chapters"}
                        </Badge>
                        <Badge
                            variant="outline"
                            className="border-white/[0.08] bg-white/[0.02] text-white/50 tabular-nums rounded-full px-2.5 text-[11px]"
                        >
                            {totalCards} {totalCards === 1 ? "card" : "cards"}
                        </Badge>
                    </div>
                </div>

                {initialLoading ? (
                    <div className="space-y-3">
                        {[0, 1, 2].map((i) => (
                            <Skeleton key={i} className="h-16 w-full rounded-2xl bg-white/[0.05]" />
                        ))}
                    </div>
                ) : chapters.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-white/[0.08] bg-white/[0.015] py-16 px-6 text-center">
                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-white/[0.08] bg-white/[0.03] text-white/35 mb-3">
                            <Layers className="h-5 w-5" />
                        </div>
                        <p className="text-sm font-medium text-white/80">No chapters created yet</p>
                        <p className="text-xs text-white/40 mt-1">
                            Use the builder on the left to publish your first chapter.
                        </p>
                    </div>
                ) : (
                    <Accordion type="single" collapsible className="w-full space-y-3">
                        {pagination.paginatedItems.map((chapter) => (
                            <AccordionItem
                                key={chapter.id}
                                value={chapter.id}
                                className="rounded-2xl border border-white/[0.08] bg-[#050507] px-5 overflow-hidden data-[state=open]:border-white/[0.16] transition-colors"
                            >
                                <AccordionTrigger className="py-4 hover:no-underline text-left">
                                    <div className="flex flex-1 items-center justify-between gap-3 pr-3 min-w-0">
                                        <div className="min-w-0">
                                            <span className="font-semibold text-sm text-white block truncate">
                                                {chapter.name}
                                            </span>
                                            <span className="text-[11px] text-white/40 line-clamp-1 font-normal mt-0.5 block">
                                                {chapter.description}
                                            </span>
                                        </div>
                                        <Badge
                                            variant="outline"
                                            className="shrink-0 border-[#4285F4]/25 bg-[#4285F4]/10 text-[#8AB4F8] tabular-nums text-[10px] rounded-full px-2.5"
                                        >
                                            {chapter.cards.length} {chapter.cards.length === 1 ? "card" : "cards"}
                                        </Badge>
                                    </div>
                                </AccordionTrigger>
                                <AccordionContent className="pb-5">
                                    <div className="space-y-4 pt-2 border-t border-white/[0.06]">
                                        <p className="text-xs text-white/60 leading-relaxed pt-2">
                                            {chapter.description}
                                        </p>

                                        {chapter.cards.length > 0 ? (
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                                {chapter.cards.map((card, idx) => (
                                                    <div
                                                        key={idx}
                                                        className="rounded-xl border border-white/[0.06] bg-white/[0.025] p-3.5 space-y-1"
                                                    >
                                                        <div className="flex items-center gap-1.5">
                                                            <FileText className="h-3.5 w-3.5 text-[#669DF6] shrink-0" />
                                                            <h5 className="font-semibold text-xs text-white truncate">
                                                                {card.title}
                                                            </h5>
                                                        </div>
                                                        <p className="text-[11px] text-white/50 leading-relaxed">
                                                            {card.content}
                                                        </p>
                                                    </div>
                                                ))}
                                            </div>
                                        ) : (
                                            <p className="text-[11px] italic text-white/35">
                                                No highlight cards attached to this chapter.
                                            </p>
                                        )}

                                        <div className="flex justify-end pt-1">
                                            <Button
                                                variant="destructive"
                                                size="sm"
                                                onClick={() => setDeleteTarget(chapter)}
                                                className="h-8 rounded-xl bg-rose-500/15 text-rose-300 border border-rose-500/25 hover:bg-rose-600 hover:text-white hover:border-rose-600"
                                            >
                                                <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                                                Delete Chapter
                                            </Button>
                                        </div>
                                    </div>
                                </AccordionContent>
                            </AccordionItem>
                        ))}
                    </Accordion>
                )}

                {!initialLoading && (
                    <BentoPagination
                        page={pagination.page}
                        totalPages={pagination.totalPages}
                        totalItems={pagination.totalItems}
                        pageSize={pagination.pageSize}
                        onPageChange={pagination.setPage}
                        onPageSizeChange={pagination.setPageSize}
                        pageSizeOptions={[5, 6, 10, 20]}
                        itemLabel="chapters"
                    />
                )}
            </div>

            <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
                <AlertDialogContent className="rounded-2xl border border-white/[0.1] bg-[#0B0B0D] text-white">
                    <AlertDialogHeader>
                        <AlertDialogTitle className="text-white">Delete chapter?</AlertDialogTitle>
                        <AlertDialogDescription className="text-white/55">
                            {deleteTarget
                                ? `This will permanently delete "${deleteTarget.name}" and its ${deleteTarget.cards.length} attached card${deleteTarget.cards.length === 1 ? "" : "s"}.`
                                : "This action cannot be undone."}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel className="rounded-xl border-white/[0.1] bg-white/[0.04] text-white hover:bg-white/[0.08] hover:text-white">
                            Cancel
                        </AlertDialogCancel>
                        <AlertDialogAction
                            onClick={() => deleteTarget && handleDelete(deleteTarget.id)}
                            className="rounded-xl bg-rose-600 text-white hover:bg-rose-700"
                        >
                            Delete Chapter
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}
