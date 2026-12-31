"use client";

import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { addDays, addYears, parseISO } from "date-fns";
import { z } from "zod";
import { DatePicker, formatDateLabel } from "@/components/common/date-picker";
import { FormField } from "@/components/common/field";
import { PhoneInput } from "@/components/common/phone-input";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { OnboardingDocument, Provider } from "@/lib/api/types";
import { finishOnboarding, saveOnboardingStep, type StepResult } from "@/lib/onboarding/actions";
import type { DocumentType } from "@/lib/onboarding/files";
import { phoneSchema } from "@/lib/phone";
import { DocumentUpload } from "./document-upload";
import { day, onFile, uploadedFile, useDocumentRecorder } from "./use-documents";
import { ReviewList, Wizard, type WizardResult, type WizardStep } from "./wizard";

const schema = z.object({
  companyName: z.string().trim().min(2, "Company name is required").max(200),
  legalName: z.string().trim().min(2, "Legal business name is required").max(200),
  ein: z.string().regex(/^\d{2}-?\d{7}$/, "Format: 12-3456789"),
  street: z.string().trim().min(3, "Business address is required"),
  city: z.string().trim().min(2, "City is required"),
  state: z.string().regex(/^[A-Za-z]{2}$/, "2-letter state"),
  zip: z.string().regex(/^\d{5}$/, "5-digit ZIP"),
  businessPhone: phoneSchema,
  businessRegistration: uploadedFile("Upload your business registration"),
  einLetter: uploadedFile("Upload your IRS EIN letter"),
  insurance: uploadedFile("Upload your commercial insurance certificate"),
  insuranceExpiry: z.string().min(1, "Expiry date is required").refine((v) => parseISO(v) > new Date(), "This insurance has expired"),
  ownerId: uploadedFile("Upload a photo of your ID"),
  selfie: uploadedFile("Take or upload a selfie"),
  consent: z.boolean().refine((v) => v, "Please confirm to continue"),
});
/** Asked only while the platform requires fleets to hold a TCP permit. */
const permit = z.object({
  tcpPermitNumber: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{3,20}$/, "Enter the TCP permit number, like TCP0012345"),
  tcpPermit: uploadedFile("Upload your TCP permit"),
  tcpPermitExpiry: z.string().min(1, "Expiry date is required").refine((v) => parseISO(v) > new Date(), "This permit has expired"),
});
const optionalPermit = schema.extend(permit.partial().shape);
type Values = z.infer<typeof optionalPermit>;
// Same values either way; the stricter schema only makes the permit fields required.
const schemaFor = (tcp: boolean) => (tcp ? (schema.extend(permit.shape) as unknown as typeof optionalPermit) : optionalPermit);

/** API field names, mapped back to this form's fields so server errors land on the right input. */
const API_FIELDS: Record<string, keyof Values> = {
  displayName: "companyName", legalName: "legalName", ein: "ein", addressLine: "street", city: "city", state: "state",
  postalCode: "zip", phone: "businessPhone", tcpPermitNumber: "tcpPermitNumber",
};

const withFormFields = (res: StepResult): StepResult =>
  res.ok ? res : { ...res, fields: Object.fromEntries(Object.entries(res.fields ?? {}).map(([k, m]) => [API_FIELDS[k] ?? k, m])) };

/** Each document's form field, and its expiry field. */
const DOC_FIELD: Partial<Record<DocumentType, [keyof Values, (keyof Values)?]>> = {
  BUSINESS_REGISTRATION: ["businessRegistration"], EIN_LETTER: ["einLetter"], INSURANCE: ["insurance", "insuranceExpiry"],
  OWNER_ID: ["ownerId"], SELFIE: ["selfie"], TCP_PERMIT: ["tcpPermit", "tcpPermitExpiry"],
};
const docField = (type: DocumentType, apiField: string) => (apiField === "expiresAt" ? DOC_FIELD[type]?.[1] : DOC_FIELD[type]?.[0]) ?? apiField;

/**
 * The required steps after a company owner signs up: legal details, business
 * documents, insurance and the owner's ID and selfie. Each step is saved as
 * they continue; the dashboard stays closed until everything is submitted.
 */
export function ProviderWizard({ provider, documents }: { provider: Provider; documents: OnboardingDocument[] }) {
  const docs = useDocumentRecorder("provider", documents);
  const insuranceDoc = docs.byType("INSURANCE");
  const permitDoc = docs.byType("TCP_PERMIT");
  const tcp = !!provider.tcpPermitRequired;
  const schema = schemaFor(tcp);
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    mode: "onTouched",
    defaultValues: {
      companyName: provider.displayName, legalName: provider.legalName ?? "", ein: provider.ein ?? "", street: provider.addressLine ?? "",
      city: provider.city ?? "", state: provider.state ?? "", zip: provider.postalCode ?? "", businessPhone: provider.phone ?? "", consent: false,
      businessRegistration: onFile(docs.byType("BUSINESS_REGISTRATION")), einLetter: onFile(docs.byType("EIN_LETTER")),
      insurance: onFile(insuranceDoc), insuranceExpiry: day(insuranceDoc?.expiresAt),
      ownerId: onFile(docs.byType("OWNER_ID")), selfie: onFile(docs.byType("SELFIE")),
      tcpPermitNumber: provider.tcpPermitNumber ?? "", tcpPermit: onFile(permitDoc), tcpPermitExpiry: day(permitDoc?.expiresAt),
    },
  });
  const reg = form.register;
  const e = form.formState.errors;
  const upload = (name: "businessRegistration" | "einLetter" | "insurance" | "ownerId" | "selfie" | "tcpPermit", type: DocumentType, label: string, hint?: string) => (
    <FormField id={name} label={label} error={e[name] as never} hint={hint}>
      <Controller name={name} control={form.control} render={({ field }) => (
        <DocumentUpload id={name} type={type} value={field.value} onChange={(file) => { field.onChange(file); field.onBlur(); }} invalid={!!e[name]} selfieHint="We compare it with your ID." />
      )} />
    </FormField>
  );
  const text = (id: keyof Values, label: string, props: React.ComponentProps<typeof Input> = {}, hint?: string) => (
    <FormField id={id} label={label} error={e[id] as never} hint={hint}><Input id={id} {...reg(id as never)} aria-invalid={!!e[id]} {...props} /></FormField>
  );

  const steps: WizardStep<Values>[] = [
    { id: "company", title: "Company details", description: "Must match your business registration.", fields: ["companyName", "legalName", "ein", "street", "city", "state", "zip", "businessPhone"], render: () => (<>
      {text("companyName", "Company name", { autoComplete: "organization" }, "Shown to riders and drivers")}
      {text("legalName", "Legal business name")}
      {text("ein", "EIN / tax ID", { placeholder: "12-3456789" })}
      {text("street", "Business address", { autoComplete: "street-address" })}
      <div className="grid grid-cols-[1fr_5rem_6rem] gap-3">{text("city", "City")}{text("state", "State", { maxLength: 2 })}{text("zip", "ZIP", { inputMode: "numeric" })}</div>
      <FormField id="businessPhone" label="Business phone" error={e.businessPhone}>
        <Controller name="businessPhone" control={form.control} render={({ field }) => <PhoneInput id="businessPhone" value={field.value} onChange={field.onChange} onBlur={field.onBlur} ref={field.ref} aria-invalid={!!e.businessPhone} />} />
      </FormField>
    </>) },
    { id: "business", title: "Business documents", description: "So we can confirm the company is registered and the EIN is yours.", fields: ["businessRegistration", "einLetter"], render: () => (<>
      {upload("businessRegistration", "BUSINESS_REGISTRATION", "Business registration", "Articles of organization, certificate of formation or state business license")}
      {upload("einLetter", "EIN_LETTER", "IRS EIN letter", "CP 575 or 147C, showing the EIN you entered")}
    </>) },
    { id: "insurance", title: "Commercial insurance", description: "Commercial auto insurance covering the vehicles you'll list. Each vehicle's own policy is added with the vehicle later.", fields: ["insurance", "insuranceExpiry"], render: () => (<>
      {upload("insurance", "INSURANCE", "Certificate of insurance")}
      <FormField id="insuranceExpiry" label="Insurance expiration date" error={e.insuranceExpiry}><Controller name="insuranceExpiry" control={form.control} render={({ field }) => <DatePicker id="insuranceExpiry" placeholder="Select expiration date" min={addDays(new Date(), 1)} max={addYears(new Date(), 3)} rangeMessage="This insurance has expired" value={field.value} onChange={field.onChange} onBlur={field.onBlur} ref={field.ref} aria-invalid={!!e.insuranceExpiry} />} /></FormField>
    </>) },
    ...(tcp ? [{ id: "permit", title: "TCP permit", description: "Your company's charter-party carrier permit from the California Public Utilities Commission (CPUC). Your cars can take rides only while it's in date.", fields: ["tcpPermitNumber", "tcpPermit", "tcpPermitExpiry"], render: () => (<>
      {text("tcpPermitNumber", "TCP permit number", { placeholder: "TCP0012345", autoCapitalize: "characters" })}
      {upload("tcpPermit", "TCP_PERMIT", "TCP permit")}
      <FormField id="tcpPermitExpiry" label="Permit expiration date" error={e.tcpPermitExpiry}><Controller name="tcpPermitExpiry" control={form.control} render={({ field }) => <DatePicker id="tcpPermitExpiry" placeholder="Select expiration date" min={addDays(new Date(), 1)} max={addYears(new Date(), 5)} rangeMessage="This permit has expired" value={field.value} onChange={field.onChange} onBlur={field.onBlur} ref={field.ref} aria-invalid={!!e.tcpPermitExpiry} />} /></FormField>
    </>) } satisfies WizardStep<Values>] : []),
    { id: "owner", title: "Verify it's you", description: "The person registering the company. Only our verification team sees these.", fields: ["ownerId", "selfie"], render: () => (<>
      {upload("ownerId", "OWNER_ID", "Your government ID", "Driver's license or passport, front side")}
      {upload("selfie", "SELFIE", "Selfie")}
    </>) },
    { id: "confirm", title: "Review and submit", description: "After approval you'll add vehicles with their registration and insurance, invite drivers and set driver pay.", fields: ["consent"], render: (f) => { const v = f.getValues(); return (<>
      <ReviewList rows={[["Company", v.companyName], ["Legal name", v.legalName], ["EIN", v.ein], ["Address", `${v.street}, ${v.city}, ${v.state?.toUpperCase()} ${v.zip}`], ["Business phone", v.businessPhone],
        ["Documents", v.businessRegistration && v.einLetter ? "Registration and EIN letter uploaded" : undefined],
        ["Insurance", v.insurance ? `Uploaded · expires ${formatDateLabel(v.insuranceExpiry)}` : undefined],
        ...(tcp ? [["TCP permit", v.tcpPermit && v.tcpPermitExpiry ? `${v.tcpPermitNumber} · expires ${formatDateLabel(v.tcpPermitExpiry)}` : undefined] as [string, string | undefined]] : []),
        ["Owner", v.ownerId && v.selfie ? "ID and selfie uploaded" : undefined]]} />
      <div className="space-y-1">
        <div className="flex items-start gap-2"><Checkbox id="consent" checked={f.watch("consent")} onCheckedChange={(c) => f.setValue("consent", c === true, { shouldValidate: true })} /><Label htmlFor="consent" className="text-sm font-normal leading-snug">I am authorized to register this business and confirm the information is accurate.</Label></div>
        {e.consent && <p role="alert" className="text-xs text-destructive">{e.consent.message}</p>}
      </div>
    </>); } },
  ];

  async function saveStep(id: string, v: Values): Promise<StepResult> {
    if (id === "company") {
      return withFormFields(await saveOnboardingStep({
        profile: {
          path: "/providers/me",
          body: {
            displayName: v.companyName, legalName: v.legalName, ein: v.ein, addressLine: v.street, city: v.city,
            state: v.state.toUpperCase(), postalCode: v.zip, phone: v.businessPhone,
          },
        },
      }));
    }
    if (id === "business") return docs.record([["BUSINESS_REGISTRATION", v.businessRegistration], ["EIN_LETTER", v.einLetter]], docField);
    if (id === "insurance") return docs.record([["INSURANCE", v.insurance, v.insuranceExpiry]], docField);
    if (id === "permit") {
      const saved = withFormFields(await saveOnboardingStep({ profile: { path: "/providers/me", body: { tcpPermitNumber: v.tcpPermitNumber } } }));
      if (!saved.ok) return saved;
      return docs.record([["TCP_PERMIT", v.tcpPermit, v.tcpPermitExpiry]], docField);
    }
    if (id === "owner") return docs.record([["OWNER_ID", v.ownerId], ["SELFIE", v.selfie]], docField);
    return { ok: true };
  }

  // Everything is saved step by step; Submit sends it to review with the owner's confirmation.
  const apply = (v: Values): Promise<WizardResult> => finishOnboarding({ role: "provider", consent: v.consent });

  // Resume at the first step with anything still missing.
  const values = form.getValues();
  const firstMissing = steps.findIndex((s) => s.id !== "confirm" && !schema.pick(Object.fromEntries(s.fields.map((f) => [f, true])) as never).safeParse(values).success);
  const start = firstMissing === -1 ? steps.length - 1 : firstMissing;

  return <Wizard form={form} steps={steps} onStepComplete={saveStep} initialStep={start} onSubmit={apply} submitLabel="Submit application" doneTitle="Company application submitted" doneText="Thanks! Your company's application is with our team now."
    doneNext={[
      "We check your company: registration, EIN letter, insurance and owner ID.",
      "Meanwhile, add your cars and invite your drivers. We check each car too.",
      "Once you're approved, set driver pay and connect Stripe, and your cars can take rides.",
    ]} />;
}
