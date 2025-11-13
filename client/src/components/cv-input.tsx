import { useState, useCallback } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Upload, FileText, Type, FolderOpen } from "lucide-react";
import { cn } from "@/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { type CV } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";

interface CVInputProps {
  onFileSelect: (file: File) => void;
  onTextPaste: (text: string) => void;
  onSavedCVSelect: (cvId: string) => void;
  selectedFile: File | null;
  pastedText: string;
  selectedCVId: string | null;
  disabled?: boolean;
}

export function CVInput({ onFileSelect, onTextPaste, onSavedCVSelect, selectedFile, pastedText, selectedCVId, disabled }: CVInputProps) {
  const [dragActive, setDragActive] = useState(false);
  const [activeTab, setActiveTab] = useState<string>("upload");

  // Fetch saved CVs
  const { data: cvs, isLoading: cvsLoading } = useQuery<CV[]>({
    queryKey: ["/api/cvs"],
  });

  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (disabled) return;

    const files = e.dataTransfer.files;
    if (files && files[0]) {
      const file = files[0];
      const validTypes = ['.pdf', '.docx', '.txt'];
      const fileExtension = '.' + file.name.split('.').pop()?.toLowerCase();
      
      if (validTypes.includes(fileExtension)) {
        onFileSelect(file);
      }
    }
  }, [disabled, onFileSelect]);

  const handleFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    if (disabled) return;
    
    const files = e.target.files;
    if (files && files[0]) {
      onFileSelect(files[0]);
    }
  }, [disabled, onFileSelect]);

  return (
    <div className="w-full" data-testid="cv-input-container">
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="upload" disabled={disabled} data-testid="tab-upload">
            <Upload className="w-4 h-4 mr-2" />
            Upload File
          </TabsTrigger>
          <TabsTrigger value="paste" disabled={disabled} data-testid="tab-paste">
            <Type className="w-4 h-4 mr-2" />
            Paste Text
          </TabsTrigger>
          <TabsTrigger value="saved" disabled={disabled} data-testid="tab-saved">
            <FolderOpen className="w-4 h-4 mr-2" />
            Saved CVs
          </TabsTrigger>
        </TabsList>

        <TabsContent value="upload" className="mt-6">
          <Card>
            <CardContent className="p-0">
              <label
                htmlFor="cv-file-input"
                onDragEnter={handleDrag}
                onDragLeave={handleDrag}
                onDragOver={handleDrag}
                onDrop={handleDrop}
                className={cn(
                  "flex flex-col items-center justify-center min-h-64 border-2 border-dashed rounded-lg cursor-pointer transition-colors hover-elevate",
                  dragActive ? "border-primary bg-primary/5" : "border-border",
                  disabled && "opacity-50 cursor-not-allowed",
                  selectedFile && "border-primary"
                )}
                data-testid="dropzone"
              >
                <input
                  id="cv-file-input"
                  type="file"
                  className="hidden"
                  accept=".pdf,.docx,.txt"
                  onChange={handleFileChange}
                  disabled={disabled}
                  data-testid="input-file"
                />
                
                <div className="flex flex-col items-center gap-4 p-8 text-center">
                  {selectedFile ? (
                    <>
                      <FileText className="w-12 h-12 text-primary" />
                      <div className="space-y-1">
                        <p className="text-base font-medium text-foreground" data-testid="text-filename">
                          {selectedFile.name}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {(selectedFile.size / 1024).toFixed(1)} KB
                        </p>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        Click or drag to replace
                      </p>
                    </>
                  ) : (
                    <>
                      <Upload className="w-12 h-12 text-muted-foreground" />
                      <div className="space-y-1">
                        <p className="text-base font-medium text-foreground">
                          Drop your CV here, or click to browse
                        </p>
                        <p className="text-sm text-muted-foreground">
                          Supports PDF, DOCX, and TXT (Max 10MB)
                        </p>
                      </div>
                    </>
                  )}
                </div>
              </label>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="paste" className="mt-6">
          <div className="space-y-3">
            <Label htmlFor="cv-text-input" className="text-base font-medium">
              Paste your CV text
            </Label>
            <Textarea
              id="cv-text-input"
              placeholder="Paste your CV text here..."
              className="min-h-64 resize-none text-base"
              value={pastedText}
              onChange={(e) => onTextPaste(e.target.value)}
              disabled={disabled}
              data-testid="textarea-cv"
            />
            <p className="text-sm text-muted-foreground">
              {pastedText.length} characters
            </p>
          </div>
        </TabsContent>

        <TabsContent value="saved" className="mt-6">
          {cvsLoading ? (
            <Card>
              <CardContent className="flex items-center justify-center min-h-64 p-8">
                <p className="text-muted-foreground">Loading your CVs...</p>
              </CardContent>
            </Card>
          ) : !cvs || cvs.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center min-h-64 p-8 gap-4">
                <FolderOpen className="w-12 h-12 text-muted-foreground" />
                <div className="text-center space-y-2">
                  <p className="text-base font-medium">No saved CVs yet</p>
                  <p className="text-sm text-muted-foreground">
                    Create your first CV to use it for analysis
                  </p>
                </div>
                <Button asChild variant="outline" data-testid="button-create-first-cv">
                  <Link href="/cv-builder">Create CV</Link>
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              <Label className="text-base font-medium">Select a CV to analyze</Label>
              <div className="grid gap-3 max-h-80 overflow-y-auto">
                {cvs.map((cv) => (
                  <Card
                    key={cv.id}
                    className={cn(
                      "cursor-pointer transition-all hover-elevate",
                      selectedCVId === cv.id && "border-primary bg-primary/5"
                    )}
                    onClick={() => !disabled && onSavedCVSelect(cv.id)}
                    data-testid={`cv-card-${cv.id}`}
                  >
                    <CardContent className="flex items-center gap-4 p-4">
                      <FileText className={cn(
                        "w-8 h-8",
                        selectedCVId === cv.id ? "text-primary" : "text-muted-foreground"
                      )} />
                      <div className="flex-1 min-w-0">
                        <p className="font-medium truncate">{cv.name}</p>
                        <p className="text-sm text-muted-foreground">
                          {cv.contactInfo.fullName || "No name provided"}
                        </p>
                      </div>
                      {selectedCVId === cv.id && (
                        <div className="w-2 h-2 rounded-full bg-primary" data-testid="selected-indicator" />
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
              <div className="flex justify-center pt-2">
                <Button asChild variant="ghost" size="sm" data-testid="button-create-new-cv">
                  <Link href="/cv-builder">+ Create New CV</Link>
                </Button>
              </div>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
