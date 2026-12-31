"use client";

import { useState, useEffect, useRef } from "react";
import { db, storage } from "@/lib/firebase";
import { collection, onSnapshot, addDoc, deleteDoc, doc, query, orderBy, serverTimestamp } from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL, deleteObject } from "firebase/storage";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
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
import { ImagePlus, Loader2, Trash2, Upload, X, Image as ImageIcon } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import Image from "next/image";
import { revalidateHomePageData } from "@/app/home-actions";
import { BentoPagination, usePagination } from "@/components/ui/bento-pagination";

interface HeroImage {
    id: string;
    url: string;
    path: string;
    createdAt: any;
}

function formatFileSize(bytes: number) {
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function HeroManager() {
    const [images, setImages] = useState<HeroImage[]>([]);
    const [initialLoading, setInitialLoading] = useState(true);
    const [loading, setLoading] = useState(false);
    const [file, setFile] = useState<File | null>(null);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [isDragging, setIsDragging] = useState(false);
    const [deleteTarget, setDeleteTarget] = useState<HeroImage | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const pagination = usePagination(images, 6);

    useEffect(() => {
        if (!file) {
            setPreviewUrl(null);
            return;
        }
        const url = URL.createObjectURL(file);
        setPreviewUrl(url);
        return () => URL.revokeObjectURL(url);
    }, [file]);

    useEffect(() => {
        console.log("[HeroManager] Setting up Firestore listener for home_hero");

        try {
            const q = query(collection(db, "home_hero"), orderBy("createdAt", "desc"));
            const unsubscribe = onSnapshot(q, (snapshot) => {
                console.log("[HeroManager] Successfully received data:", snapshot.docs.length, "documents");
                const data = snapshot.docs.map((doc) => ({
                    id: doc.id,
                    ...doc.data(),
                })) as HeroImage[];
                setImages(data);
                setInitialLoading(false);
            }, (error: any) => {
                console.error("[HeroManager] Firestore error details:", {
                    code: error.code,
                    message: error.message,
                    customData: error.customData,
                    fullError: error
                });
                setInitialLoading(false);
                toast({
                    title: "Error",
                    description: `Failed to load hero images. Error: ${error.code} - ${error.message}`,
                    variant: "destructive",
                });
            });

            return () => unsubscribe();
        } catch (error: any) {
            console.error("[HeroManager] Error setting up listener:", error);
            setInitialLoading(false);
            toast({
                title: "Error",
                description: "Failed to initialize data listener.",
                variant: "destructive",
            });
        }
    }, []);

    const selectFile = (selected: File | null) => {
        if (!selected) return;
        if (!selected.type.startsWith("image/")) {
            toast({
                title: "Invalid file",
                description: "Please select an image file.",
                variant: "destructive",
            });
            return;
        }
        setFile(selected);
    };

    const clearSelection = () => {
        setFile(null);
        if (fileInputRef.current) {
            fileInputRef.current.value = "";
        }
    };

    const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        setIsDragging(false);
        const droppedFile = e.dataTransfer.files?.[0] || null;
        selectFile(droppedFile);
    };

    const handleUpload = async () => {
        if (!file) return;

        setLoading(true);
        try {
            const storagePath = `home/hero/${Date.now()}_${file.name}`;
            const storageRef = ref(storage, storagePath);

            await uploadBytes(storageRef, file);
            const downloadURL = await getDownloadURL(storageRef);

            await addDoc(collection(db, "home_hero"), {
                url: downloadURL,
                path: storagePath,
                createdAt: serverTimestamp()
            });

            await revalidateHomePageData();

            clearSelection();
            toast({
                title: "Success",
                description: "Hero image uploaded.",
            });
        } catch (error: any) {
            console.error("Upload error:", error);
            if (error.code === "storage/unauthorized") {
                toast({
                    title: "Permission Error",
                    description: "You do not have permission to upload files. Please grant the 'Storage Object Admin' role to the service account.",
                    variant: "destructive",
                });
            } else {
                toast({
                    title: "Error",
                    description: "Failed to upload image. Check console for details.",
                    variant: "destructive",
                });
            }
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async (image: HeroImage) => {
        setDeleteTarget(null);
        setLoading(true);
        try {
            if (image.path) {
                const storageRef = ref(storage, image.path);
                try {
                    await deleteObject(storageRef);
                } catch (storageError: any) {
                    if (storageError.code === "storage/unauthorized") {
                        throw new Error("Permission denied in Firebase Storage. Please grant the 'Storage Object Admin' role to your service account.");
                    }
                    console.warn(`Could not delete storage file, but proceeding to delete database entry. Reason: ${storageError.code}`);
                }
            }

            await deleteDoc(doc(db, "home_hero", image.id));
            await revalidateHomePageData();

            toast({
                title: "Success",
                description: "Hero image record deleted successfully.",
            });
        } catch (error: any) {
            console.error("Delete operation failed:", error);
            toast({
                title: "Deletion Failed",
                description: error.message || "An unexpected error occurred.",
                variant: "destructive",
            });
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="space-y-6">
            {/* Upload Panel */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
                <div
                    className={`lg:col-span-8 relative rounded-2xl border border-dashed transition-colors ${
                        isDragging
                            ? "border-[#4285F4] bg-[#4285F4]/10"
                            : "border-white/[0.12] bg-white/[0.02] hover:border-white/[0.22] hover:bg-white/[0.03]"
                    }`}
                    onDragOver={(e) => {
                        e.preventDefault();
                        setIsDragging(true);
                    }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={handleDrop}
                >
                    <input
                        id="hero-image"
                        type="file"
                        accept="image/*"
                        ref={fileInputRef}
                        className="sr-only"
                        onChange={(e) => selectFile(e.target.files?.[0] || null)}
                    />

                    {previewUrl && file ? (
                        <div className="flex flex-col sm:flex-row items-center gap-4 p-4">
                            <div className="relative w-full sm:w-52 aspect-video rounded-xl overflow-hidden border border-white/[0.1] bg-black shrink-0">
                                <Image
                                    src={previewUrl}
                                    alt="Hero preview"
                                    fill
                                    unoptimized
                                    className="object-cover"
                                />
                            </div>
                            <div className="flex-1 min-w-0 w-full space-y-2 text-center sm:text-left">
                                <p className="text-sm font-medium text-white truncate">{file.name}</p>
                                <p className="text-xs text-white/45 tabular-nums">
                                    {formatFileSize(file.size)} · Ready to publish
                                </p>
                                <div className="flex items-center justify-center sm:justify-start gap-2 pt-1">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={() => fileInputRef.current?.click()}
                                        className="h-8 rounded-lg border-white/[0.1] bg-white/[0.03] text-xs text-white/80 hover:bg-white/[0.08]"
                                    >
                                        Replace
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        onClick={clearSelection}
                                        className="h-8 rounded-lg text-xs text-white/55 hover:text-white hover:bg-white/[0.06]"
                                    >
                                        <X className="mr-1 h-3.5 w-3.5" />
                                        Clear
                                    </Button>
                                </div>
                            </div>
                        </div>
                    ) : (
                        <label
                            htmlFor="hero-image"
                            className="flex flex-col sm:flex-row items-center justify-center sm:justify-start gap-4 p-6 cursor-pointer"
                        >
                            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#4285F4]/25 bg-[#4285F4]/10 text-[#669DF6] shrink-0">
                                <ImagePlus className="h-5 w-5" />
                            </div>
                            <div className="text-center sm:text-left">
                                <p className="text-sm font-medium text-white">
                                    Drop a banner image here, or <span className="text-[#669DF6]">browse</span>
                                </p>
                                <p className="text-xs text-white/45 mt-0.5">
                                    PNG, JPG, or WebP · Landscape 16:9 images look sharpest on the carousel
                                </p>
                            </div>
                        </label>
                    )}
                </div>

                <div className="lg:col-span-4 rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4 flex flex-col justify-between gap-3">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-white/55">Active Slides</span>
                        <Badge
                            variant="outline"
                            className="border-white/[0.1] bg-[#0B0B0D] text-white/85 tabular-nums rounded-full px-2.5"
                        >
                            {images.length}
                        </Badge>
                    </div>
                    <p className="text-[11px] text-white/40 leading-relaxed">
                        Uploaded banners appear immediately in the home page hero slider after cache revalidation.
                    </p>
                    <Button
                        onClick={handleUpload}
                        disabled={!file || loading}
                        className="w-full h-10 rounded-xl bg-[#4285F4] text-white hover:bg-[#3367D6] disabled:bg-white/[0.06] disabled:text-white/30"
                    >
                        {loading ? (
                            <>
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                Uploading...
                            </>
                        ) : (
                            <>
                                <Upload className="mr-2 h-4 w-4" />
                                Upload Slide
                            </>
                        )}
                    </Button>
                </div>
            </div>

            {/* Slides Grid */}
            <div className="space-y-3">
                <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-white/45">
                        Published Banners
                    </h3>
                    <span className="text-xs text-white/40 tabular-nums">
                        {images.length} {images.length === 1 ? "image" : "images"}
                    </span>
                </div>

                {initialLoading ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {[0, 1, 2].map((i) => (
                            <Skeleton key={i} className="aspect-video w-full rounded-2xl bg-white/[0.05]" />
                        ))}
                    </div>
                ) : images.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-white/[0.08] bg-white/[0.015] py-14 px-6 text-center">
                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-white/[0.08] bg-white/[0.03] text-white/35 mb-3">
                            <ImageIcon className="h-5 w-5" />
                        </div>
                        <p className="text-sm font-medium text-white/80">No hero banners uploaded yet</p>
                        <p className="text-xs text-white/40 mt-1">
                            Select a 16:9 image above to add your first carousel slide.
                        </p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {pagination.paginatedItems.map((image, idx) => {
                            const slideNumber = (pagination.page - 1) * pagination.pageSize + idx + 1;
                            return (
                            <div
                                key={image.id}
                                className="group relative rounded-2xl overflow-hidden border border-white/[0.08] bg-[#050507] aspect-video transition-all hover:border-white/[0.2]"
                            >
                                <Image
                                    src={image.url}
                                    alt={`Hero slide ${slideNumber}`}
                                    fill
                                    sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                                    className="object-cover transition-transform duration-500 group-hover:scale-105"
                                />
                                <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
                                <div className="absolute top-3 left-3">
                                    <span className="inline-flex items-center rounded-full border border-white/15 bg-black/60 backdrop-blur-md px-2.5 py-0.5 text-[11px] font-medium text-white/90 tabular-nums">
                                        Slide {slideNumber}
                                    </span>
                                </div>
                                <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                    <Button
                                        variant="destructive"
                                        size="sm"
                                        disabled={loading}
                                        onClick={() => setDeleteTarget(image)}
                                        className="rounded-xl bg-rose-600/90 hover:bg-rose-600 text-white shadow-lg"
                                    >
                                        <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                                        Remove
                                    </Button>
                                </div>
                                <Button
                                    variant="destructive"
                                    size="icon"
                                    disabled={loading}
                                    onClick={() => setDeleteTarget(image)}
                                    className="absolute top-3 right-3 h-8 w-8 rounded-lg bg-black/65 hover:bg-rose-600 text-white/90 border border-white/15 md:hidden"
                                    aria-label="Delete hero image"
                                >
                                    <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                            </div>
                            );
                        })}
                    </div>
                )}

                {!initialLoading && (
                    <BentoPagination
                        page={pagination.page}
                        totalPages={pagination.totalPages}
                        totalItems={pagination.totalItems}
                        pageSize={pagination.pageSize}
                        onPageChange={pagination.setPage}
                        onPageSizeChange={pagination.setPageSize}
                        pageSizeOptions={[6, 9, 12]}
                        itemLabel="slides"
                    />
                )}
            </div>

            <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
                <AlertDialogContent className="rounded-2xl border border-white/[0.1] bg-[#0B0B0D] text-white">
                    <AlertDialogHeader>
                        <AlertDialogTitle className="text-white">Delete hero banner?</AlertDialogTitle>
                        <AlertDialogDescription className="text-white/55">
                            This will permanently remove the image from storage and take it off the home page carousel.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel className="rounded-xl border-white/[0.1] bg-white/[0.04] text-white hover:bg-white/[0.08] hover:text-white">
                            Cancel
                        </AlertDialogCancel>
                        <AlertDialogAction
                            onClick={() => deleteTarget && handleDelete(deleteTarget)}
                            className="rounded-xl bg-rose-600 text-white hover:bg-rose-700"
                        >
                            Delete
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}
