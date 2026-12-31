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
import { Camera, ImagePlus, Loader2, Trash2, Trophy, Upload, X } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import Image from "next/image";
import { revalidateHomePageData } from "@/app/home-actions";
import { BentoPagination, usePagination } from "@/components/ui/bento-pagination";

interface GalleryImage {
    id: string;
    url: string;
    path: string;
    type: "moments" | "milestones";
    createdAt: any;
}

function formatFileSize(bytes: number) {
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function GalleryManager() {
    const [images, setImages] = useState<GalleryImage[]>([]);
    const [initialLoading, setInitialLoading] = useState(true);
    const [loading, setLoading] = useState(false);
    const [file, setFile] = useState<File | null>(null);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [isDragging, setIsDragging] = useState(false);
    const [type, setType] = useState<"moments" | "milestones">("moments");
    const [deleteTarget, setDeleteTarget] = useState<GalleryImage | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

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
        console.log("[GalleryManager] Setting up Firestore listener for home_gallery");

        try {
            const q = query(collection(db, "home_gallery"), orderBy("createdAt", "desc"));
            const unsubscribe = onSnapshot(q, (snapshot) => {
                console.log("[GalleryManager] Successfully received data:", snapshot.docs.length, "documents");
                const data = snapshot.docs.map((doc) => ({
                    id: doc.id,
                    ...doc.data(),
                })) as GalleryImage[];
                setImages(data);
                setInitialLoading(false);
            }, (error: any) => {
                console.error("[GalleryManager] Firestore error details:", {
                    code: error.code,
                    message: error.message,
                    customData: error.customData,
                    fullError: error
                });
                setInitialLoading(false);
                toast({
                    title: "Error",
                    description: `Failed to load gallery images. Error: ${error.code} - ${error.message}`,
                    variant: "destructive",
                });
            });

            return () => unsubscribe();
        } catch (error: any) {
            console.error("[GalleryManager] Error setting up listener:", error);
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

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            selectFile(e.target.files[0]);
        }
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
            const path = `home/gallery/${type}/${Date.now()}_${file.name}`;
            const storageRef = ref(storage, path);

            const snapshot = await uploadBytes(storageRef, file);
            const url = await getDownloadURL(snapshot.ref);

            await addDoc(collection(db, "home_gallery"), {
                url,
                path,
                type,
                createdAt: serverTimestamp(),
            });

            await revalidateHomePageData();

            toast({
                title: "Success",
                description: "Image uploaded successfully.",
            });
            clearSelection();
        } catch (error: any) {
            console.error("Upload error:", error);
            if (error.code === "storage/unauthorized") {
                toast({
                    title: "Permission Error",
                    description: "You do not have permission to upload files. Please grant the 'Storage Object Admin' role.",
                    variant: "destructive",
                });
            } else {
                toast({
                    title: "Error",
                    description: "Failed to upload image.",
                    variant: "destructive",
                });
            }
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async (image: GalleryImage) => {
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
                    console.warn(`Could not delete storage file, but proceeding. Reason: ${storageError.code}`);
                }
            }

            await deleteDoc(doc(db, "home_gallery", image.id));
            await revalidateHomePageData();

            toast({
                title: "Success",
                description: "Gallery image record deleted.",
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

    const momentsImages = images.filter((img) => img.type === "moments");
    const milestonesImages = images.filter((img) => img.type === "milestones");
    const momentsPagination = usePagination(momentsImages, 10);
    const milestonesPagination = usePagination(milestonesImages, 10);

    return (
        <div className="space-y-8">
            {/* Upload Bar */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
                <div className="lg:col-span-5 rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4 flex flex-col justify-between gap-4">
                    <div className="space-y-2.5">
                        <span className="text-xs font-medium text-white/55 block">Upload Category</span>
                        <div className="grid grid-cols-2 gap-2 p-1 rounded-xl border border-white/[0.08] bg-[#050507]">
                            <button
                                type="button"
                                onClick={() => setType("moments")}
                                className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-medium transition-all ${
                                    type === "moments"
                                        ? "bg-[#4285F4]/15 text-[#8AB4F8] shadow-[inset_0_0_0_1px_rgba(66,133,244,0.35)]"
                                        : "text-white/55 hover:text-white/85"
                                }`}
                            >
                                <Camera className="h-3.5 w-3.5" />
                                Moments
                                <span className="text-[10px] opacity-70 tabular-nums">{momentsImages.length}</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setType("milestones")}
                                className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-medium transition-all ${
                                    type === "milestones"
                                        ? "bg-amber-500/15 text-amber-300 shadow-[inset_0_0_0_1px_rgba(245,158,11,0.35)]"
                                        : "text-white/55 hover:text-white/85"
                                }`}
                            >
                                <Trophy className="h-3.5 w-3.5" />
                                Milestones
                                <span className="text-[10px] opacity-70 tabular-nums">{milestonesImages.length}</span>
                            </button>
                        </div>
                    </div>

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
                                Upload to {type === "moments" ? "Moments" : "Milestones"}
                            </>
                        )}
                    </Button>
                </div>

                <div
                    className={`lg:col-span-7 relative rounded-2xl border border-dashed transition-colors ${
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
                        id="gallery-image"
                        type="file"
                        accept="image/*"
                        ref={fileInputRef}
                        className="sr-only"
                        onChange={handleFileChange}
                    />

                    {previewUrl && file ? (
                        <div className="flex flex-col sm:flex-row items-center gap-4 p-4 h-full">
                            <div className="relative h-24 w-24 rounded-xl overflow-hidden border border-white/[0.1] bg-black shrink-0">
                                <Image
                                    src={previewUrl}
                                    alt="Gallery preview"
                                    fill
                                    unoptimized
                                    className="object-cover"
                                />
                            </div>
                            <div className="flex-1 min-w-0 text-center sm:text-left space-y-1.5">
                                <p className="text-sm font-medium text-white truncate">{file.name}</p>
                                <p className="text-xs text-white/45 tabular-nums">
                                    {formatFileSize(file.size)} · Saving to{" "}
                                    <span className="capitalize text-white/75">{type}</span>
                                </p>
                                <div className="flex items-center justify-center sm:justify-start gap-2 pt-1">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={() => fileInputRef.current?.click()}
                                        className="h-7 rounded-lg border-white/[0.1] bg-white/[0.03] text-xs text-white/80 hover:bg-white/[0.08]"
                                    >
                                        Replace
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        onClick={clearSelection}
                                        className="h-7 rounded-lg text-xs text-white/55 hover:text-white hover:bg-white/[0.06]"
                                    >
                                        <X className="mr-1 h-3 w-3" />
                                        Clear
                                    </Button>
                                </div>
                            </div>
                        </div>
                    ) : (
                        <label
                            htmlFor="gallery-image"
                            className="flex flex-col sm:flex-row items-center justify-center sm:justify-start gap-4 p-6 h-full cursor-pointer"
                        >
                            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#4285F4]/25 bg-[#4285F4]/10 text-[#669DF6] shrink-0">
                                <ImagePlus className="h-5 w-5" />
                            </div>
                            <div className="text-center sm:text-left">
                                <p className="text-sm font-medium text-white">
                                    Drop a gallery photo here, or <span className="text-[#669DF6]">browse</span>
                                </p>
                                <p className="text-xs text-white/45 mt-0.5">
                                    PNG, JPG, or WebP · Added instantly to the selected category
                                </p>
                            </div>
                        </label>
                    )}
                </div>
            </div>

            {/* Moments Section */}
            <div className="space-y-3">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <Camera className="h-4 w-4 text-[#669DF6]" />
                        <h3 className="text-sm font-semibold text-white">Moments</h3>
                        <Badge
                            variant="outline"
                            className="border-white/[0.1] bg-white/[0.03] text-white/70 tabular-nums rounded-full px-2"
                        >
                            {momentsImages.length}
                        </Badge>
                    </div>
                </div>

                {initialLoading ? (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5">
                        {[0, 1, 2, 3, 4].map((i) => (
                            <Skeleton key={i} className="aspect-square w-full rounded-2xl bg-white/[0.05]" />
                        ))}
                    </div>
                ) : momentsImages.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-white/[0.08] bg-white/[0.015] py-10 px-6 text-center">
                        <p className="text-xs font-medium text-white/60">No moments uploaded yet.</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5">
                        {momentsPagination.paginatedItems.map((image) => (
                            <div
                                key={image.id}
                                className="relative group rounded-2xl overflow-hidden border border-white/[0.08] bg-[#050507] aspect-square transition-all hover:border-white/[0.2]"
                            >
                                <Image
                                    src={image.url}
                                    alt="Moments gallery photo"
                                    fill
                                    sizes="(max-width: 640px) 50vw, (max-width: 1024px) 25vw, 20vw"
                                    className="object-cover transition-transform duration-500 group-hover:scale-105"
                                />
                                <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                    <Button
                                        variant="destructive"
                                        size="icon"
                                        disabled={loading}
                                        onClick={() => setDeleteTarget(image)}
                                        className="h-9 w-9 rounded-xl bg-rose-600/90 hover:bg-rose-600 text-white shadow-lg"
                                        aria-label="Delete moment image"
                                    >
                                        <Trash2 className="h-4 w-4" />
                                    </Button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {!initialLoading && (
                    <BentoPagination
                        page={momentsPagination.page}
                        totalPages={momentsPagination.totalPages}
                        totalItems={momentsPagination.totalItems}
                        pageSize={momentsPagination.pageSize}
                        onPageChange={momentsPagination.setPage}
                        onPageSizeChange={momentsPagination.setPageSize}
                        pageSizeOptions={[5, 10, 20, 30]}
                        itemLabel="moments"
                    />
                )}
            </div>

            {/* Milestones Section */}
            <div className="space-y-3 pt-2 border-t border-white/[0.06]">
                <div className="flex items-center justify-between pt-4">
                    <div className="flex items-center gap-2">
                        <Trophy className="h-4 w-4 text-amber-400" />
                        <h3 className="text-sm font-semibold text-white">Milestones</h3>
                        <Badge
                            variant="outline"
                            className="border-white/[0.1] bg-white/[0.03] text-white/70 tabular-nums rounded-full px-2"
                        >
                            {milestonesImages.length}
                        </Badge>
                    </div>
                </div>

                {initialLoading ? (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5">
                        {[0, 1, 2, 3, 4].map((i) => (
                            <Skeleton key={i} className="aspect-square w-full rounded-2xl bg-white/[0.05]" />
                        ))}
                    </div>
                ) : milestonesImages.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-white/[0.08] bg-white/[0.015] py-10 px-6 text-center">
                        <p className="text-xs font-medium text-white/60">No milestones uploaded yet.</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5">
                        {milestonesPagination.paginatedItems.map((image) => (
                            <div
                                key={image.id}
                                className="relative group rounded-2xl overflow-hidden border border-white/[0.08] bg-[#050507] aspect-square transition-all hover:border-white/[0.2]"
                            >
                                <Image
                                    src={image.url}
                                    alt="Milestones gallery photo"
                                    fill
                                    sizes="(max-width: 640px) 50vw, (max-width: 1024px) 25vw, 20vw"
                                    className="object-cover transition-transform duration-500 group-hover:scale-105"
                                />
                                <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                    <Button
                                        variant="destructive"
                                        size="icon"
                                        disabled={loading}
                                        onClick={() => setDeleteTarget(image)}
                                        className="h-9 w-9 rounded-xl bg-rose-600/90 hover:bg-rose-600 text-white shadow-lg"
                                        aria-label="Delete milestone image"
                                    >
                                        <Trash2 className="h-4 w-4" />
                                    </Button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {!initialLoading && (
                    <BentoPagination
                        page={milestonesPagination.page}
                        totalPages={milestonesPagination.totalPages}
                        totalItems={milestonesPagination.totalItems}
                        pageSize={milestonesPagination.pageSize}
                        onPageChange={milestonesPagination.setPage}
                        onPageSizeChange={milestonesPagination.setPageSize}
                        pageSizeOptions={[5, 10, 20, 30]}
                        itemLabel="milestones"
                    />
                )}
            </div>

            <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
                <AlertDialogContent className="rounded-2xl border border-white/[0.1] bg-[#0B0B0D] text-white">
                    <AlertDialogHeader>
                        <AlertDialogTitle className="text-white">Delete gallery photo?</AlertDialogTitle>
                        <AlertDialogDescription className="text-white/55">
                            This will permanently delete the image from Firebase Storage and remove it from the{" "}
                            <span className="capitalize text-white/80">{deleteTarget?.type}</span> gallery.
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
