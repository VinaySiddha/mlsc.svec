"use client";

import { useState, useEffect, useRef } from "react";
import { db, storage } from "@/lib/firebase";
import { collection, onSnapshot, addDoc, deleteDoc, doc, query, orderBy, serverTimestamp } from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL, deleteObject } from "firebase/storage";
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
import { ImagePlus, Loader2, Trash2, Plus, Users, X } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import Image from "next/image";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { revalidateHomePageData } from "@/app/home-actions";
import { BentoPagination, usePagination } from "@/components/ui/bento-pagination";

interface Ambassador {
    id: string;
    name: string;
    description: string;
    photoUrl: string;
    photoPath: string;
    createdAt: any;
}

export function AmbassadorManager() {
    const [ambassadors, setAmbassadors] = useState<Ambassador[]>([]);
    const [initialLoading, setInitialLoading] = useState(true);
    const [loading, setLoading] = useState(false);
    const [isOpen, setIsOpen] = useState(false);
    const [deleteTarget, setDeleteTarget] = useState<Ambassador | null>(null);

    // Form state
    const [name, setName] = useState("");
    const [description, setDescription] = useState("");
    const [file, setFile] = useState<File | null>(null);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const pagination = usePagination(ambassadors, 6);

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
        console.log("[AmbassadorManager] Setting up Firestore listener for home_ambassadors");

        try {
            const q = query(collection(db, "home_ambassadors"), orderBy("createdAt", "desc"));
            const unsubscribe = onSnapshot(q, (snapshot) => {
                console.log("[AmbassadorManager] Successfully received data:", snapshot.docs.length, "documents");
                const data = snapshot.docs.map((doc) => {
                    const raw = doc.data();
                    return {
                        id: doc.id,
                        ...raw,
                    } as Ambassador;
                }).filter(item => item.name && item.photoUrl);
                setAmbassadors(data);
                setInitialLoading(false);
            }, (error: any) => {
                console.error("[AmbassadorManager] Firestore error details:", {
                    code: error.code,
                    message: error.message,
                    customData: error.customData,
                    fullError: error
                });
                setInitialLoading(false);
                toast({
                    title: "Error",
                    description: `Failed to load ambassadors. Error: ${error.code} - ${error.message}`,
                    variant: "destructive",
                });
            });

            return () => unsubscribe();
        } catch (error: any) {
            console.error("[AmbassadorManager] Error setting up listener:", error);
            setInitialLoading(false);
            toast({
                title: "Error",
                description: "Failed to initialize data listener.",
                variant: "destructive",
            });
        }
    }, []);

    const resetForm = () => {
        setName("");
        setDescription("");
        setFile(null);
        if (fileInputRef.current) {
            fileInputRef.current.value = "";
        }
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            setFile(e.target.files[0]);
        }
    };

    const handleAddAmbassador = async () => {
        if (!file || !name || !description) {
            toast({
                title: "Missing fields",
                description: "Please fill in all fields and upload a photo.",
                variant: "destructive",
            });
            return;
        }

        setLoading(true);
        try {
            const path = `home/ambassadors/${Date.now()}_${file.name}`;
            const storageRef = ref(storage, path);

            const snapshot = await uploadBytes(storageRef, file);
            const photoUrl = await getDownloadURL(snapshot.ref);

            await addDoc(collection(db, "home_ambassadors"), {
                name,
                description,
                photoUrl,
                photoPath: path,
                createdAt: serverTimestamp(),
            });

            await revalidateHomePageData();

            toast({
                title: "Success",
                description: "Ambassador added successfully.",
            });
            resetForm();
            setIsOpen(false);
        } catch (error: any) {
            console.error("Add error:", error);
            if (error.code === "storage/unauthorized") {
                toast({
                    title: "Permission Error",
                    description: "You do not have permission to upload files. Please grant the 'Storage Object Admin' role.",
                    variant: "destructive",
                });
            } else {
                toast({
                    title: "Error",
                    description: "Failed to add ambassador.",
                    variant: "destructive",
                });
            }
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async (ambassador: Ambassador) => {
        setDeleteTarget(null);
        setLoading(true);
        try {
            if (ambassador.photoPath) {
                const storageRef = ref(storage, ambassador.photoPath);
                try {
                    await deleteObject(storageRef);
                } catch (storageError: any) {
                    if (storageError.code === "storage/unauthorized") {
                        throw new Error("Permission denied in Firebase Storage. Please grant the 'Storage Object Admin' role to your service account.");
                    }
                    console.warn(`Could not delete storage file, but proceeding. Reason: ${storageError.code}`);
                }
            }

            await deleteDoc(doc(db, "home_ambassadors", ambassador.id));
            await revalidateHomePageData();

            toast({
                title: "Success",
                description: "Ambassador record deleted.",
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
            {/* Toolbar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-white/45">
                        Featured Profiles
                    </h3>
                    <Badge
                        variant="outline"
                        className="border-white/[0.1] bg-white/[0.03] text-white/75 tabular-nums rounded-full px-2.5"
                    >
                        {ambassadors.length}
                    </Badge>
                </div>

                <Dialog
                    open={isOpen}
                    onOpenChange={(open) => {
                        setIsOpen(open);
                        if (!open && !loading) resetForm();
                    }}
                >
                    <DialogTrigger asChild>
                        <Button className="h-9 rounded-xl bg-[#4285F4] text-white hover:bg-[#3367D6] px-4">
                            <Plus className="mr-1.5 h-4 w-4" />
                            Add Ambassador
                        </Button>
                    </DialogTrigger>
                    <DialogContent className="sm:max-w-[480px] rounded-2xl border border-white/[0.1] bg-[#0B0B0D] text-white">
                        <DialogHeader>
                            <DialogTitle className="text-lg font-semibold text-white">Add Ambassador</DialogTitle>
                            <DialogDescription className="text-xs text-white/50">
                                Upload a square portrait and short bio to showcase on the home page.
                            </DialogDescription>
                        </DialogHeader>
                        <div className="grid gap-5 py-3">
                            {/* Photo Upload Preview */}
                            <div className="flex items-center gap-4">
                                <input
                                    id="photo"
                                    ref={fileInputRef}
                                    type="file"
                                    accept="image/*"
                                    className="sr-only"
                                    onChange={handleFileChange}
                                />
                                <label
                                    htmlFor="photo"
                                    className="relative flex h-24 w-24 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-2xl border border-dashed border-white/[0.15] bg-white/[0.03] transition-colors hover:border-[#4285F4]/60 hover:bg-[#4285F4]/5"
                                >
                                    {previewUrl ? (
                                        <Image
                                            src={previewUrl}
                                            alt="Ambassador preview"
                                            fill
                                            unoptimized
                                            className="object-cover"
                                        />
                                    ) : (
                                        <div className="flex flex-col items-center gap-1 text-white/40">
                                            <ImagePlus className="h-5 w-5" />
                                            <span className="text-[10px] font-medium">Photo</span>
                                        </div>
                                    )}
                                </label>
                                <div className="min-w-0 flex-1 space-y-1.5">
                                    <Label htmlFor="photo" className="text-xs font-medium text-white cursor-pointer">
                                        Portrait Photo <span className="text-rose-400">*</span>
                                    </Label>
                                    <p className="text-[11px] text-white/45">
                                        {file ? file.name : "Click the preview box to choose a square PNG, JPG, or WebP."}
                                    </p>
                                    {file && (
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => {
                                                setFile(null);
                                                if (fileInputRef.current) fileInputRef.current.value = "";
                                            }}
                                            className="h-7 px-2 text-[11px] text-white/50 hover:text-white hover:bg-white/[0.06]"
                                        >
                                            <X className="mr-1 h-3 w-3" />
                                            Remove photo
                                        </Button>
                                    )}
                                </div>
                            </div>

                            <div className="flex flex-col gap-2">
                                <Label htmlFor="name" className="text-xs font-medium text-white/75">
                                    Full Name <span className="text-rose-400">*</span>
                                </Label>
                                <Input
                                    id="name"
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    placeholder="e.g. Aanya Sharma"
                                    className="h-10 rounded-xl border-white/[0.1] bg-white/[0.03] text-white placeholder:text-white/30 focus-visible:ring-[#4285F4]/40"
                                />
                            </div>

                            <div className="flex flex-col gap-2">
                                <Label htmlFor="description" className="text-xs font-medium text-white/75">
                                    Short Bio / Description <span className="text-rose-400">*</span>
                                </Label>
                                <InputGroup className="rounded-xl bg-white/[0.03] border-white/[0.1]">
                                    <InputGroupTextarea
                                        id="description"
                                        value={description}
                                        onChange={(e) => setDescription(e.target.value)}
                                        placeholder="Highlight their role, achievements, or impact..."
                                        className="min-h-24 text-sm text-white focus-visible:ring-0 placeholder:text-white/30"
                                    />
                                    <InputGroupAddon align="block-end" className="border-white/[0.08] bg-white/[0.02]">
                                        <InputGroupText className="text-white/40 tabular-nums text-[11px]">
                                            {(description || "").length} characters
                                        </InputGroupText>
                                    </InputGroupAddon>
                                </InputGroup>
                            </div>
                        </div>
                        <DialogFooter className="gap-2 sm:gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setIsOpen(false)}
                                disabled={loading}
                                className="rounded-xl border-white/[0.1] bg-white/[0.03] text-white/80 hover:bg-white/[0.08] hover:text-white"
                            >
                                Cancel
                            </Button>
                            <Button
                                onClick={handleAddAmbassador}
                                disabled={loading}
                                className="rounded-xl bg-[#4285F4] text-white hover:bg-[#3367D6]"
                            >
                                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                Save Ambassador
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            </div>

            {/* Cards Grid */}
            {initialLoading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                    {[0, 1, 2].map((i) => (
                        <div key={i} className="rounded-2xl border border-white/[0.08] bg-white/[0.02] overflow-hidden">
                            <Skeleton className="aspect-square w-full bg-white/[0.05]" />
                            <div className="p-4 space-y-2">
                                <Skeleton className="h-4 w-2/3 bg-white/[0.06]" />
                                <Skeleton className="h-3 w-full bg-white/[0.04]" />
                                <Skeleton className="h-3 w-4/5 bg-white/[0.04]" />
                            </div>
                        </div>
                    ))}
                </div>
            ) : ambassadors.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-white/[0.08] bg-white/[0.015] py-14 px-6 text-center">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-white/[0.08] bg-white/[0.03] text-white/35 mb-3">
                        <Users className="h-5 w-5" />
                    </div>
                    <p className="text-sm font-medium text-white/80">No ambassadors added yet</p>
                    <p className="text-xs text-white/40 mt-1 mb-4">
                        Add your first featured ambassador to display on the home page.
                    </p>
                    <Button
                        size="sm"
                        onClick={() => setIsOpen(true)}
                        className="rounded-xl bg-[#4285F4]/15 text-[#8AB4F8] border border-[#4285F4]/30 hover:bg-[#4285F4]/25"
                    >
                        <Plus className="mr-1.5 h-3.5 w-3.5" />
                        Add Ambassador
                    </Button>
                </div>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                    {pagination.paginatedItems.map((ambassador) => (
                        <article
                            key={ambassador.id}
                            className="group rounded-2xl border border-white/[0.08] bg-[#050507] overflow-hidden transition-all hover:border-white/[0.18]"
                        >
                            <div className="relative aspect-square w-full overflow-hidden bg-black">
                                <Image
                                    src={ambassador.photoUrl}
                                    alt={ambassador.name}
                                    fill
                                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                                    className="object-cover transition-transform duration-500 group-hover:scale-105"
                                />
                                <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#050507] via-[#050507]/40 to-transparent" />
                                <Button
                                    variant="destructive"
                                    size="icon"
                                    disabled={loading}
                                    onClick={() => setDeleteTarget(ambassador)}
                                    className="absolute top-3 right-3 h-8 w-8 rounded-xl border border-white/15 bg-black/65 text-white/90 backdrop-blur-md opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity hover:bg-rose-600 hover:border-rose-500"
                                    aria-label={`Delete ${ambassador.name}`}
                                >
                                    <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                            </div>
                            <div className="p-4 pt-2 space-y-1.5">
                                <h3 className="font-semibold text-base text-white truncate">
                                    {ambassador.name}
                                </h3>
                                <p className="text-xs text-white/50 leading-relaxed line-clamp-3">
                                    {ambassador.description}
                                </p>
                            </div>
                        </article>
                    ))}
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
                    itemLabel="ambassadors"
                />
            )}

            <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
                <AlertDialogContent className="rounded-2xl border border-white/[0.1] bg-[#0B0B0D] text-white">
                    <AlertDialogHeader>
                        <AlertDialogTitle className="text-white">Remove ambassador?</AlertDialogTitle>
                        <AlertDialogDescription className="text-white/55">
                            {deleteTarget
                                ? `This will permanently remove ${deleteTarget.name} and their photo from the home page.`
                                : "This action cannot be undone."}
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
                            Remove
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}
