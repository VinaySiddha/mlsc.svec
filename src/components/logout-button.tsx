
"use client";

import { LogOut } from "lucide-react";
import { Button } from "./ui/button";
import { logoutAction } from "@/lib/go-client";
import { useRouter } from "next/navigation";
import { useToast } from "@/hooks/use-toast";

export function LogoutButton() {
    const router = useRouter();
    const { toast } = useToast();

    const handleLogout = async () => {
        await logoutAction();
        toast({
            title: "Logged Out",
            description: "You have been successfully logged out.",
        });
        window.location.href = '/login';
    }

    return (
        <Button variant="outline" onClick={handleLogout}>
            <LogOut className="mr-2 h-4 w-4" />
            <span>Log Out</span>
        </Button>
    )
}
