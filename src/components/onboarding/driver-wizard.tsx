"use client";

import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { addDays, addYears, parseISO, subYears } from "date-fns";
import { z } from "zod";
import { DatePicker, formatDateLabel } from "@/components/common/date-picker";
import { FormField } from "@/components/common/field";
import { PhoneInput } from "@/components/common/phone-input";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { DriverProfile, OnboardingDocument } from "@/lib/api/types";
import { finishOnboarding, saveOnboardingStep, type StepResult } from "@/lib/onboarding/actions";
import type { DocumentType } from "@/lib/onboarding/files";
import { phoneSchema } from "@/lib/phone";
import { DocumentUpload } from "./document-upload";
import { day, onFile, uploadedFile, useDocumentRecorder } from "./use-documents";
import { ReviewList, Wizard, type WizardResult, type WizardStep } from "./wizard";

const eighteenYearsAgo = () => { const d = new Date(); d.setFullYear(d.getFullYear() - 18); return d; };
const inFuture = (v: string) => !v || parseISO(v) > new Date();

const fields = z.object({
  legalName: z.string().trim().min(2, "Legal full name is required").max(120),
  phone: phoneSchema,
  dob: z.string().min(1, "Date of birth is required").refine((v) => parseISO(v) <= eighteenYearsAgo(), "You must be at least 18"),
  street: z.string().trim().min(3, "Street address is required"),
  city: z.string().trim().min(2, "City is required"),
  state: z.string().regex(/^[A-Za-z]{2}$/, "2-letter state"),
  zip: z.string().regex(/^\d{5}$/, "5-digit ZIP"),
  licenseNumber: z.string().trim().min(4, "License number is required").max(32),
  licenseState: z.string().regex(/^[A-Za-z]{2}$/, "2-letter state"),
  licenseExpiry: z.string().min(1, "Expiry date is required").refine((v) => parseISO(v) > new Date(), "This license has expired"),
  licenseFront: uploadedFile("Upload a photo of the front of your license"),
  licenseBack: uploadedFile("Upload a photo of the back of your license"),
  insurance: uploadedFile("Upload your insurance card or policy"),
  insuranceExpiry: z.string().min(1, "Expiry date is required").refine((v) => parseISO(v) > new Date(), "This insurance has expired"),
  vehicleRegistration: uploadedFile("").optional(),
  vehicleRegistrationExpiry: z.string().refine(inFuture, "This registration has expired"),
  selfie: uploadedFile("Take or upload a selfie"),
  emergencyName: z.string().trim().min(2, "Contact name is required"),
  emergencyPhone: phoneSchema,
  consentBackground: z.boolean().refine((v) => v, "Consent is required to proceed"),
  consentAccuracy: z.boolean().refine((v) => v, "Please confirm your information is accurate"),
});
// The vehicle registration is optional, but once uploaded it needs its expiry date.
const schema = fields.refine((v) => !v.vehicleRegistration || v.vehicleRegistrationExpiry, {
  message: "Add the date your registration expires",
  path: ["vehicleRegistrationExpiry"],
});
type Values = z.infer<typeof fields>;

/** API field names, mapped back to this form's fields so server errors land on the right input. */
const API_FIELDS: Record<string, keyof Values> = {
  name: "legalName", phone: "phone", dateOfBirth: "dob", addressLine: "street", city: "city", state: "state", postalCode: "zip",
  licenseNumber: "licenseNumber", licenseState: "licenseState", licenseExpiresAt: "licenseExpiry",
  emergencyContactName: "emergencyName", emergencyContactPhone: "emergencyPhone",
};
/** Each document's form field, and its expiry field. */
const DOC_FIELD: Partial<Record<DocumentType, [keyof Values, (keyof Values)?]>> = {
  LICENSE_FRONT: ["licenseFront"], LICENSE_BACK: ["licenseBack"], INSURANCE: ["insurance", "insuranceExpiry"],
  VEHICLE_REGISTRATION: ["vehicleRegistration", "vehicleRegistrationExpiry"], SELFIE: ["selfie"],
};
const docField = (type: DocumentType, apiField: string) => (apiField === "expiresAt" ? DOC_FIELD[type]?.[1] : DOC_FIELD[type]?.[0]) ?? apiField;

function withFormFields(res: StepResult, map: Record<string, keyof Values>): StepResult {
  if (res.ok) return res;
  return { ...res, fields: Object.fromEntries(Object.entries(res.fields ?? {}).map(([k, m]) => [map[k] ?? k, m])) };
}

/** What the driver has already given, from the API. */
export type DriverOnboardingData = {
  name: string;
  phone: string | null;
  driverId: string;
  profile: DriverProfile;
  documents: OnboardingDocument[];
};

/**
 * The required steps after a driver signs up. Each step is saved as they
 * continue, so they pick up where they left off; the dashboard stays closed
 * until every step is done.
 */
export function DriverWizard({ data }: { data: DriverOnboardingData }) {
  const p = data.profile;
  const docs = useDocumentRecorder("driver", data.documents);
  const insuranceDoc = docs.byType("INSURANCE");
  const registrationDoc = docs.byType("VEHICLE_REGISTRATION");
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    mode: "onTouched",
    defaultValues: {
      legalName: data.name, phone: data.phone ?? "", dob: day(p.dateOfBirth),
      street: p.addressLine ?? "", city: p.city ?? "", state: p.state ?? "", zip: p.postalCode ?? "",
      licenseNumber: p.licenseNumber ?? "", licenseState: p.licenseState ?? "", licenseExpiry: day(p.licenseExpiresAt),
      licenseFront: onFile(docs.byType("LICENSE_FRONT")), licenseBack: onFile(docs.byType("LICENSE_BACK")),
      insurance: onFile(insuranceDoc), insuranceExpiry: day(insuranceDoc?.expiresAt),
      vehicleRegistration: onFile(registrationDoc), vehicleRegistrationExpiry: day(registrationDoc?.expiresAt),
      selfie: onFile(docs.byType("SELFIE")),
      emergencyName: p.emergencyContactName ?? "", emergencyPhone: p.emergencyContactPhone ?? "",
      consentBackground: false, consentAccuracy: false,
    },
  });
  const reg = form.register;
  const e = form.formState.errors;
  const upload = (name: "licenseFront" | "licenseBack" | "insurance" | "vehicleRegistration" | "selfie", type: DocumentType, label: string) => (
    <FormField id={name} label={label} error={e[name] as never}>
      <Controller name={name} control={form.control} render={({ field }) => (
        <DocumentUpload id={name} type={type} value={field.value} onChange={(file) => { field.onChange(file); field.onBlur(); }} invalid={!!e[name]} selfieHint="We compare it with your license photo." />
      )} />
    </FormField>
  );

  const steps: WizardStep<Values>[] = [
    { id: "personal", title: "Personal information", description: "Must match your government-issued ID.", fields: ["legalName", "phone", "dob", "street", "city", "state", "zip"], render: () => (<>
      <FormField id="legalName" label="Legal full name" error={e.legalName}><Input id="legalName" autoComplete="name" {...reg("legalName")} aria-invalid={!!e.legalName} /></FormField>
      <FormField id="phone" label="Mobile phone" error={e.phone}><Controller name="phone" control={form.control} render={({ field }) => <PhoneInput id="phone" value={field.value} onChange={field.onChange} onBlur={field.onBlur} ref={field.ref} aria-invalid={!!e.phone} />} /></FormField>
      <FormField id="dob" label="Date of birth" error={e.dob}><Controller name="dob" control={form.control} render={({ field }) => <DatePicker id="dob" startView="year" placeholder="Select your date of birth" min={subYears(new Date(), 100)} max={eighteenYearsAgo()} rangeMessage="You must be at least 18" value={field.value} onChange={field.onChange} onBlur={field.onBlur} ref={field.ref} aria-invalid={!!e.dob} />} /></FormField>
      <FormField id="street" label="Residential address" error={e.street}><Input id="street" autoComplete="street-address" {...reg("street")} aria-invalid={!!e.street} /></FormField>
      <div className="grid grid-cols-[1fr_5rem_6rem] gap-3">
        <FormField id="city" label="City" error={e.city}><Input id="city" autoComplete="address-level2" {...reg("city")} aria-invalid={!!e.city} /></FormField>
        <FormField id="state" label="State" error={e.state}><Input id="state" maxLength={2} autoComplete="address-level1" {...reg("state")} aria-invalid={!!e.state} /></FormField>
        <FormField id="zip" label="ZIP" error={e.zip}><Input id="zip" inputMode="numeric" autoComplete="postal-code" {...reg("zip")} aria-invalid={!!e.zip} /></FormField>
      </div>
    </>) },
    { id: "license", title: "Driver's license", description: "We check it during verification and remind you before it expires. You can't take jobs with an expired license.", fields: ["licenseNumber", "licenseState", "licenseExpiry", "licenseFront", "licenseBack"], render: () => (<>
      <div className="grid grid-cols-[1fr_6rem] gap-3">
        <FormField id="licenseNumber" label="License number" error={e.licenseNumber}><Input id="licenseNumber" autoComplete="off" {...reg("licenseNumber")} aria-invalid={!!e.licenseNumber} /></FormField>
        <FormField id="licenseState" label="State" error={e.licenseState}><Input id="licenseState" maxLength={2} {...reg("licenseState")} aria-invalid={!!e.licenseState} /></FormField>
      </div>
      <FormField id="licenseExpiry" label="Expiration date" error={e.licenseExpiry}><Controller name="licenseExpiry" control={form.control} render={({ field }) => <DatePicker id="licenseExpiry" placeholder="Select expiration date" min={addDays(new Date(), 1)} max={addYears(new Date(), 15)} rangeMessage="This license has expired" value={field.value} onChange={field.onChange} onBlur={field.onBlur} ref={field.ref} aria-invalid={!!e.licenseExpiry} />} /></FormField>
      {upload("licenseFront", "LICENSE_FRONT", "Front of your license")}
      {upload("licenseBack", "LICENSE_BACK", "Back of your license")}
    </>) },
    { id: "insurance", title: "Insurance and vehicle", description: "Upload your current auto insurance card or policy page. Our team checks it before you can take jobs.", fields: ["insurance", "insuranceExpiry", "vehicleRegistration", "vehicleRegistrationExpiry"], render: (f) => (<>
      {upload("insurance", "INSURANCE", "Insurance document")}
      <FormField id="insuranceExpiry" label="Insurance expiration date" error={e.insuranceExpiry}><Controller name="insuranceExpiry" control={form.control} render={({ field }) => <DatePicker id="insuranceExpiry" placeholder="Select expiration date" min={addDays(new Date(), 1)} max={addYears(new Date(), 3)} rangeMessage="This insurance has expired" value={field.value} onChange={field.onChange} onBlur={field.onBlur} ref={field.ref} aria-invalid={!!e.insuranceExpiry} />} /></FormField>
      <div className="space-y-5 border-t pt-6">
        <div>
          <p className="text-sm font-medium">Vehicle registration <span className="font-normal text-muted-foreground">(optional)</span></p>
          <p className="mt-1 text-xs text-muted-foreground">Only if you&apos;ll drive your own car. Fleet cars already have their papers on file.</p>
        </div>
        {upload("vehicleRegistration", "VEHICLE_REGISTRATION", "Registration document")}
        {f.watch("vehicleRegistration") && (
          <FormField id="vehicleRegistrationExpiry" label="Registration expiration date" error={e.vehicleRegistrationExpiry}><Controller name="vehicleRegistrationExpiry" control={form.control} render={({ field }) => <DatePicker id="vehicleRegistrationExpiry" placeholder="Select expiration date" min={addDays(new Date(), 1)} max={addYears(new Date(), 3)} rangeMessage="This registration has expired" value={field.value} onChange={field.onChange} onBlur={field.onBlur} ref={field.ref} aria-invalid={!!e.vehicleRegistrationExpiry} />} /></FormField>
        )}
      </div>
    </>) },
    { id: "selfie", title: "Take a selfie", description: "So we can confirm it's really you. Only our verification team sees it.", fields: ["selfie"], render: () => (
      upload("selfie", "SELFIE", "Selfie")
    ) },
    { id: "finish", title: "Emergency contact and consent", description: "Last step. Our team reviews your application once you submit it.", fields: ["emergencyName", "emergencyPhone", "consentBackground", "consentAccuracy"], render: (f) => { const v = f.getValues(); return (<>
      <div className="grid gap-5 sm:grid-cols-2">
        <FormField id="emergencyName" label="Emergency contact name" error={e.emergencyName}><Input id="emergencyName" {...reg("emergencyName")} aria-invalid={!!e.emergencyName} /></FormField>
        <FormField id="emergencyPhone" label="Emergency contact phone" error={e.emergencyPhone}><Controller name="emergencyPhone" control={form.control} render={({ field }) => <PhoneInput id="emergencyPhone" autoComplete="off" value={field.value} onChange={field.onChange} onBlur={field.onBlur} ref={field.ref} aria-invalid={!!e.emergencyPhone} />} /></FormField>
      </div>
      <ReviewList rows={[
        ["Legal name", v.legalName], ["Date of birth", formatDateLabel(v.dob)], ["Address", `${v.street}, ${v.city}, ${v.state?.toUpperCase()} ${v.zip}`],
        ["License", `${v.licenseNumber} (${v.licenseState?.toUpperCase()}) · expires ${formatDateLabel(v.licenseExpiry)}`],
        ["License photos", v.licenseFront && v.licenseBack ? "Front and back uploaded" : undefined],
        ["Insurance", v.insurance ? `Uploaded · expires ${formatDateLabel(v.insuranceExpiry)}` : undefined],
        ["Vehicle registration", v.vehicleRegistration ? `Uploaded · expires ${formatDateLabel(v.vehicleRegistrationExpiry)}` : "Not added (optional)"],
        ["Selfie", v.selfie ? "Uploaded" : undefined],
      ]} />
      {([["consentBackground", "I consent to a criminal background check, motor vehicle record check and sex offender registry check."], ["consentAccuracy", "I confirm all information and documents I provide are accurate."]] as const).map(([k, text]) => (
        <div key={k} className="space-y-1">
          <div className="flex items-start gap-2"><Checkbox id={k} checked={f.watch(k)} onCheckedChange={(c) => f.setValue(k, c === true, { shouldValidate: true })} /><Label htmlFor={k} className="text-sm font-normal leading-snug">{text}</Label></div>
          {e[k] && <p role="alert" className="text-xs text-destructive">{e[k]?.message}</p>}
        </div>
      ))}
    </>); } },
  ];

  async function saveStep(id: string, v: Values): Promise<StepResult> {
    if (id === "personal") {
      return withFormFields(await saveOnboardingStep({
        account: { name: v.legalName, phone: v.phone },
        profile: { path: "/drivers/me", body: { dateOfBirth: v.dob, addressLine: v.street, city: v.city, state: v.state.toUpperCase(), postalCode: v.zip } },
      }), API_FIELDS);
    }
    if (id === "license") {
      const saved = withFormFields(await saveOnboardingStep({
        profile: { path: "/drivers/me", body: { licenseNumber: v.licenseNumber, licenseState: v.licenseState.toUpperCase(), licenseExpiresAt: v.licenseExpiry } },
      }), API_FIELDS);
      if (!saved.ok) return saved;
      return docs.record([["LICENSE_FRONT", v.licenseFront], ["LICENSE_BACK", v.licenseBack]], docField);
    }
    if (id === "insurance") {
      return docs.record([["INSURANCE", v.insurance, v.insuranceExpiry], ["VEHICLE_REGISTRATION", v.vehicleRegistration, v.vehicleRegistrationExpiry]], docField);
    }
    if (id === "selfie") return docs.record([["SELFIE", v.selfie]], docField);
    return { ok: true };
  }

  async function submit(v: Values): Promise<WizardResult> {
    const saved = withFormFields(await saveOnboardingStep({
      profile: { path: "/drivers/me", body: { emergencyContactName: v.emergencyName, emergencyContactPhone: v.emergencyPhone } },
    }), API_FIELDS);
    if (!saved.ok) return saved;
    return finishOnboarding({ role: "driver", consentBackground: v.consentBackground, consentAccuracy: v.consentAccuracy });
  }

  // Resume at the first step with anything still missing.
  const values = form.getValues();
  const firstMissing = steps.findIndex((s) => s.id !== "finish" && !fields.pick(Object.fromEntries(s.fields.map((f) => [f, true])) as never).safeParse(values).success);
  const start = firstMissing === -1 ? steps.length - 1 : firstMissing;

  return (
    <Wizard
      form={form} steps={steps} onStepComplete={saveStep} onSubmit={submit} initialStep={start}
      submitLabel="Submit application" doneTitle="Application submitted"
      doneText="Thanks! Your application is with our team now."
      doneNext={[
        "We check your license, insurance, selfie and background.",
        "Meanwhile, join your fleet with their invitation or invite code.",
        "Once you're approved and your fleet gives you a car, rides show up under Available jobs.",
      ]}
    />
  );
}
