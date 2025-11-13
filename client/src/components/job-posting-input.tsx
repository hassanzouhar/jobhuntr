import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Briefcase } from "lucide-react";

interface JobPostingInputProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

export function JobPostingInput({ value, onChange, disabled }: JobPostingInputProps) {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Briefcase className="w-5 h-5 text-muted-foreground" />
        <Label htmlFor="job-posting" className="text-base font-medium">
          Job Posting (Optional)
        </Label>
      </div>
      <Textarea
        id="job-posting"
        placeholder="Paste the job description here to get a match score and tailored suggestions..."
        className="min-h-48 resize-none text-base"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        data-testid="textarea-job-posting"
      />
      <p className="text-sm text-muted-foreground">
        {value.length > 0 ? `${value.length} characters` : "Add a job posting to get personalized match analysis"}
      </p>
    </div>
  );
}
