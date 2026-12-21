import { useState } from "react";
import { LockKeyhole } from "lucide-react";
import { Button } from "#components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "#components/ui/dialog";
import { Field, FieldLabel } from "#components/ui/field";
import { Input } from "#components/ui/input";

export default function ArchivePasswordModal({ message, onClose, onSubmit }: {
    message: string; onClose: () => void; onSubmit: (password: string) => void;
}) {
    const [password, setPassword] = useState("");
    return <Dialog open onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="w-[min(90vw,400px)] max-w-none gap-0 rounded-2xl border border-white/10 bg-zinc-950 p-0 text-white sm:max-w-none">
            <form onSubmit={(event) => { event.preventDefault(); if (password) onSubmit(password); }}>
                <DialogHeader className="border-b border-white/10 px-5 pb-4 pt-5 pr-12">
                    <div className="mb-1 flex items-center gap-2 text-xs uppercase tracking-wider text-white/45"><LockKeyhole size={14} /> Archive</div>
                    <DialogTitle className="text-lg font-light">Archive password</DialogTitle>
                    <DialogDescription className="text-xs text-white/50">{message}</DialogDescription>
                </DialogHeader>
                <div className="p-5">
                    <Field>
                        <FieldLabel htmlFor="archive-password">Password</FieldLabel>
                        <Input id="archive-password" type="password" autoFocus autoComplete="off" value={password} onChange={(event) => setPassword(event.target.value)} className="border-white/10 bg-white/5 text-white" />
                    </Field>
                </div>
                <DialogFooter className="justify-end border-t border-white/10 px-5 py-4">
                    <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
                    <Button type="submit" disabled={!password} className="bg-cyan-100 text-zinc-950 hover:bg-cyan-50">Continue</Button>
                </DialogFooter>
            </form>
        </DialogContent>
    </Dialog>;
}
