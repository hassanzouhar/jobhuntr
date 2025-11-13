import { useParams, useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { insertCvSchema, type InsertCV, type CV } from "@shared/schema";
import { Plus, Trash2, Save, Download, ArrowLeft } from "lucide-react";
import { z } from "zod";
import { useState, useEffect, useMemo } from "react";
import { SectionAnalysisPanel } from "@/components/section-analysis-panel";

// Form CV type without userId (server-controlled)
type FormCV = Omit<InsertCV, "userId">;

// Schema for form validation (without userId)
const formCvSchema = insertCvSchema.omit({ userId: true });


export default function CVBuilder() {
  const { id } = useParams<{ id?: string }>();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [isSaving, setIsSaving] = useState(false);

  // Fetch CV if editing
  const { data: cv, isLoading } = useQuery<CV>({
    queryKey: ["/api/cvs", id],
    enabled: !!id,
  });

  // Memoized blank template for default values
  const blankTemplate = useMemo((): FormCV => ({
    name: "",
    contactInfo: {
      fullName: "",
      email: "",
      phone: "",
      linkedin: "",
      location: "",
    },
    profile: "",
    experiences: [{
      id: crypto.randomUUID(),
      title: "",
      company: "",
      location: "",
      dateRange: "",
      bullets: [""],
    }],
    education: [{
      id: crypto.randomUUID(),
      degree: "",
      school: "",
      years: "",
    }],
    skills: [""],
    certifications: [],
    languages: [],
  }), []);

  // Memoized function to transform CV to form format
  const transformCvToForm = useMemo(() => (cvData: CV | undefined): FormCV => {
    if (!cvData) return blankTemplate;
    return {
      name: cvData.name,
      contactInfo: cvData.contactInfo,
      profile: cvData.profile || "",
      experiences: cvData.experiences,
      education: cvData.education,
      skills: cvData.skills,
      certifications: cvData.certifications || [],
      languages: cvData.languages || [],
    };
  }, [blankTemplate]);

  // Form setup with default values
  const form = useForm<FormCV>({
    resolver: zodResolver(formCvSchema),
    defaultValues: blankTemplate,
  });

  // Reset form when CV data loads (guarded to prevent continuous resets)
  useEffect(() => {
    if (!cv || form.formState.isDirty) return;
    form.reset(transformCvToForm(cv));
  }, [cv?.id, form, transformCvToForm]);

  // Field arrays for dynamic sections
  const { fields: experienceFields, append: appendExperience, remove: removeExperience } = useFieldArray({
    control: form.control,
    name: "experiences",
  });

  const { fields: educationFields, append: appendEducation, remove: removeEducation } = useFieldArray({
    control: form.control,
    name: "education",
  });

  const { fields: skillFields, append: appendSkill, remove: removeSkill } = useFieldArray({
    control: form.control as any,
    name: "skills" as any,
  });

  const { fields: certFields, append: appendCert, remove: removeCert } = useFieldArray({
    control: form.control as any,
    name: "certifications" as any,
  });

  const { fields: langFields, append: appendLang, remove: removeLang } = useFieldArray({
    control: form.control as any,
    name: "languages" as any,
  });

  // Save mutation
  const saveMutation = useMutation<CV, Error, FormCV>({
    mutationFn: async (data: FormCV) => {
      const method = id ? "PATCH" : "POST";
      const url = id ? `/api/cvs/${id}` : "/api/cvs";
      
      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(id ? data : { cvData: data }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Failed to save CV");
      }

      return response.json();
    },
    onSuccess: async (savedCv: CV) => {
      queryClient.invalidateQueries({ queryKey: ["/api/cvs"] });
      toast({
        title: "Success",
        description: "CV saved successfully",
      });
      if (!id) {
        // Wait for the query to be updated before navigating
        await queryClient.refetchQueries({ queryKey: ["/api/cvs", savedCv.id] });
        setLocation(`/cv-builder/${savedCv.id}`);
      } else {
        // Refetch current CV to ensure form is in sync
        await queryClient.refetchQueries({ queryKey: ["/api/cvs", id] });
      }
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to save CV",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: FormCV) => {
    console.log("Form submitted with data:", data);
    console.log("Form errors:", form.formState.errors);
    setIsSaving(true);
    saveMutation.mutate(data, {
      onSettled: () => {
        setIsSaving(false);
        // Refetch CV data to ensure form and exports are in sync
        if (id) {
          queryClient.invalidateQueries({ queryKey: ["/api/cvs", id] });
        }
      },
    });
  };

  const handleExport = async (format: 'json' | 'html') => {
    if (!id) {
      toast({
        title: "Save first",
        description: "Please save your CV before exporting",
        variant: "destructive",
      });
      return;
    }

    try {
      const response = await fetch(`/api/cvs/${id}/export/${format}`, {
        credentials: 'include',
      });

      if (!response.ok) {
        throw new Error('Export failed');
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${form.getValues('name')}.${format}`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      toast({
        title: "Success",
        description: `CV exported as ${format.toUpperCase()}`,
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to export CV",
        variant: "destructive",
      });
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-muted-foreground">Loading CV...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="container max-w-4xl py-8 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setLocation("/cv-library")}
              data-testid="button-back-to-library"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Library
            </Button>
            <h1 className="text-3xl font-bold" data-testid="heading-cv-builder">
              {id ? 'Edit CV' : 'Create New CV'}
            </h1>
          </div>
          <div className="flex gap-2">
            {id && (
              <>
                <Button
                  variant="outline"
                  onClick={() => handleExport('json')}
                  data-testid="button-export-json"
                >
                  <Download className="h-4 w-4 mr-2" />
                  JSON
                </Button>
                <Button
                  variant="outline"
                  onClick={() => handleExport('html')}
                  data-testid="button-export-html"
                >
                  <Download className="h-4 w-4 mr-2" />
                  HTML
                </Button>
              </>
            )}
          </div>
        </div>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            {/* Basic Info */}
            <Card>
              <CardHeader>
                <CardTitle>Basic Information</CardTitle>
                <CardDescription>CV name and personal details</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>CV Name</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g., Software Engineer CV" {...field} data-testid="input-cv-name" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="contactInfo.fullName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Full Name</FormLabel>
                      <FormControl>
                        <Input placeholder="John Doe" {...field} data-testid="input-full-name" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="contactInfo.email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email</FormLabel>
                      <FormControl>
                        <Input type="email" placeholder="john@example.com" {...field} data-testid="input-email" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="contactInfo.phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Phone (Optional)</FormLabel>
                      <FormControl>
                        <Input placeholder="+1 234 567 8900" {...field} data-testid="input-phone" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="contactInfo.linkedin"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>LinkedIn (Optional)</FormLabel>
                      <FormControl>
                        <Input placeholder="linkedin.com/in/johndoe" {...field} data-testid="input-linkedin" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="contactInfo.location"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Location (Optional)</FormLabel>
                      <FormControl>
                        <Input placeholder="San Francisco, CA" {...field} data-testid="input-location" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="profile"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Profile Summary (Optional)</FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder="Brief professional summary..."
                          className="resize-none"
                          rows={4}
                          {...field}
                          value={field.value || ""}
                          data-testid="textarea-profile"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                {/* Section Analysis Panel - only show when editing existing CV */}
                {id && (
                  <SectionAnalysisPanel
                    cvId={id}
                    sectionType="summary"
                    sectionContent={form.watch("profile") || ""}
                    sectionLabel="Profile Summary"
                  />
                )}
              </CardContent>
            </Card>

            {/* Experience Section */}
            <Card>
              <CardHeader>
                <CardTitle>Experience</CardTitle>
                <CardDescription>Work history and achievements</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {experienceFields.map((field, index) => (
                  <div key={field.id} className="space-y-4 p-4 border rounded-md">
                    <div className="flex justify-between items-center">
                      <h3 className="font-medium">Experience {index + 1}</h3>
                      {experienceFields.length > 1 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => removeExperience(index)}
                          data-testid={`button-remove-experience-${index}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>

                    <FormField
                      control={form.control}
                      name={`experiences.${index}.title`}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Job Title</FormLabel>
                          <FormControl>
                            <Input placeholder="Software Engineer" {...field} data-testid={`input-experience-title-${index}`} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name={`experiences.${index}.company`}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Company</FormLabel>
                          <FormControl>
                            <Input placeholder="Tech Corp" {...field} data-testid={`input-experience-company-${index}`} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name={`experiences.${index}.location`}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Location (Optional)</FormLabel>
                          <FormControl>
                            <Input placeholder="San Francisco, CA" {...field} data-testid={`input-experience-location-${index}`} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name={`experiences.${index}.dateRange`}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Date Range</FormLabel>
                          <FormControl>
                            <Input placeholder="Jan 2020 - Present" {...field} data-testid={`input-experience-daterange-${index}`} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    {/* Bullets as textarea (one per line) */}
                    <FormField
                      control={form.control}
                      name={`experiences.${index}.bullets`}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Achievements & Responsibilities</FormLabel>
                          <FormControl>
                            <Textarea
                              placeholder="Enter one achievement or responsibility per line..."
                              className="min-h-[100px]"
                              value={Array.isArray(field.value) ? field.value.join('\n') : ''}
                              onChange={(e) => {
                                // Store all lines during editing (preserve blank lines for UX)
                                const lines = e.target.value.split('\n');
                                field.onChange(lines);
                              }}
                              onBlur={() => {
                                // Filter out empty lines when field loses focus, ensure array exists
                                const currentValue = Array.isArray(field.value) ? field.value : [''];
                                const filtered = currentValue.filter((line: string) => line?.trim?.());
                                field.onChange(filtered.length > 0 ? filtered : ['']);
                              }}
                              data-testid={`textarea-experience-bullets-${index}`}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    {/* Section Analysis Panel - only show when editing existing CV */}
                    {id && (
                      <SectionAnalysisPanel
                        cvId={id}
                        sectionType="experience"
                        sectionIndex={index}
                        sectionContent={(() => {
                          const exp = form.watch(`experiences.${index}`);
                          if (!exp) return "";
                          const bullets = Array.isArray(exp.bullets) ? exp.bullets.filter((b: string) => b?.trim()).join('\n') : '';
                          return `${exp.title || ''} at ${exp.company || ''}\n${bullets}`;
                        })()}
                        sectionLabel={`Experience ${index + 1}`}
                      />
                    )}
                  </div>
                ))}
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => appendExperience({
                    id: crypto.randomUUID(),
                    title: "",
                    company: "",
                    location: "",
                    dateRange: "",
                    bullets: [""],
                  })}
                  data-testid="button-add-experience"
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Add Experience
                </Button>
              </CardContent>
            </Card>

            {/* Education Section */}
            <Card>
              <CardHeader>
                <CardTitle>Education</CardTitle>
                <CardDescription>Academic background</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {educationFields.map((field, index) => (
                  <div key={field.id} className="space-y-4 p-4 border rounded-md">
                    <div className="flex justify-between items-center">
                      <h3 className="font-medium">Education {index + 1}</h3>
                      {educationFields.length > 1 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => removeEducation(index)}
                          data-testid={`button-remove-education-${index}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>

                    <FormField
                      control={form.control}
                      name={`education.${index}.degree`}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Degree</FormLabel>
                          <FormControl>
                            <Input placeholder="Bachelor of Science in Computer Science" {...field} data-testid={`input-education-degree-${index}`} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name={`education.${index}.school`}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>School</FormLabel>
                          <FormControl>
                            <Input placeholder="University of Example" {...field} data-testid={`input-education-school-${index}`} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name={`education.${index}.years`}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Years</FormLabel>
                          <FormControl>
                            <Input placeholder="2016 - 2020" {...field} data-testid={`input-education-years-${index}`} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                ))}
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => appendEducation({
                    id: crypto.randomUUID(),
                    degree: "",
                    school: "",
                    years: "",
                  })}
                  data-testid="button-add-education"
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Add Education
                </Button>
              </CardContent>
            </Card>

            {/* Skills Section */}
            <Card>
              <CardHeader>
                <CardTitle>Skills</CardTitle>
                <CardDescription>Technical and soft skills</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {skillFields.map((field, index) => (
                  <div key={field.id} className="flex gap-2">
                    <FormField
                      control={form.control}
                      name={`skills.${index}` as any}
                      render={({ field }) => (
                        <FormItem className="flex-1">
                          <FormControl>
                            <Input placeholder="e.g., React, TypeScript, Leadership" {...field} data-testid={`input-skill-${index}`} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    {skillFields.length > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => removeSkill(index)}
                        data-testid={`button-remove-skill-${index}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                ))}
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => appendSkill("")}
                  data-testid="button-add-skill"
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Add Skill
                </Button>
              </CardContent>
            </Card>

            {/* Certifications Section (Optional) */}
            <Card>
              <CardHeader>
                <CardTitle>Certifications (Optional)</CardTitle>
                <CardDescription>Professional certifications and licenses</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {certFields.length === 0 ? (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => appendCert("")}
                    data-testid="button-add-first-certification"
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Add Certification
                  </Button>
                ) : (
                  <>
                    {certFields.map((field, index) => (
                      <div key={field.id} className="flex gap-2">
                        <FormField
                          control={form.control}
                          name={`certifications.${index}` as any}
                          render={({ field }) => (
                            <FormItem className="flex-1">
                              <FormControl>
                                <Input placeholder="e.g., AWS Certified Developer" {...field} data-testid={`input-certification-${index}`} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => removeCert(index)}
                          data-testid={`button-remove-certification-${index}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => appendCert("")}
                      data-testid="button-add-certification"
                    >
                      <Plus className="h-4 w-4 mr-2" />
                      Add Certification
                    </Button>
                  </>
                )}
              </CardContent>
            </Card>

            {/* Languages Section (Optional) */}
            <Card>
              <CardHeader>
                <CardTitle>Languages (Optional)</CardTitle>
                <CardDescription>Languages you speak</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {langFields.length === 0 ? (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => appendLang("")}
                    data-testid="button-add-first-language"
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Add Language
                  </Button>
                ) : (
                  <>
                    {langFields.map((field, index) => (
                      <div key={field.id} className="flex gap-2">
                        <FormField
                          control={form.control}
                          name={`languages.${index}` as any}
                          render={({ field }) => (
                            <FormItem className="flex-1">
                              <FormControl>
                                <Input placeholder="e.g., English (Native), Spanish (Fluent)" {...field} data-testid={`input-language-${index}`} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => removeLang(index)}
                          data-testid={`button-remove-language-${index}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => appendLang("")}
                      data-testid="button-add-language"
                    >
                      <Plus className="h-4 w-4 mr-2" />
                      Add Language
                    </Button>
                  </>
                )}
              </CardContent>
            </Card>

            {/* Save Button (Bottom) */}
            <div className="flex justify-end">
              <Button
                type="submit"
                disabled={isSaving || saveMutation.isPending}
                data-testid="button-save-cv-bottom"
              >
                <Save className="h-4 w-4 mr-2" />
                {isSaving || saveMutation.isPending ? "Saving..." : "Save CV"}
              </Button>
            </div>
          </form>
        </Form>
      </div>
    </div>
  );
}
