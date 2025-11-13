import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2 } from "lucide-react";

interface SaveCVModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (name: string) => void;
  defaultName: string;
  isSaving: boolean;
}

export function SaveCVModal({
  open,
  onOpenChange,
  onSave,
  defaultName,
  isSaving,
}: SaveCVModalProps) {
  const [cvName, setCvName] = useState(defaultName);
  
  // Reset cvName whenever defaultName changes
  useEffect(() => {
    setCvName(defaultName);
  }, [defaultName]);

  const handleSave = () => {
    if (cvName.trim()) {
      onSave(cvName.trim());
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-testid="modal-save-cv">
        <DialogHeader>
          <DialogTitle>Save to CV Library</DialogTitle>
          <DialogDescription>
            Give your CV a name so you can easily find it later. You can edit the structured data after saving.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="cv-name">CV Name</Label>
            <Input
              id="cv-name"
              value={cvName}
              onChange={(e) => setCvName(e.target.value)}
              placeholder="e.g., Software Engineer CV"
              disabled={isSaving}
              data-testid="input-cv-name"
              onKeyDown={(e) => {
                if (e.key === "Enter" && !isSaving && cvName.trim()) {
                  handleSave();
                }
              }}
            />
          </div>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isSaving}
            data-testid="button-cancel-save"
          >
            Cancel
          </Button>
          <Button
            onClick={handleSave}
            disabled={isSaving || !cvName.trim()}
            data-testid="button-confirm-save"
          >
            {isSaving ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Saving...
              </>
            ) : (
              "Save CV"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
