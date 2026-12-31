/** Rules for the registration documents drivers and companies upload, shared by the upload route and the forms. */
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];
export const DOCUMENT_CONTENT_TYPES = [...IMAGE_TYPES, "application/pdf"];
/** 10 MB, decimal: what people are told, and what the API and the reverse proxy allow. */
export const MAX_UPLOAD_BYTES = 10_000_000;

export type DocumentType =
  | "SELFIE" | "INSURANCE" | "LICENSE_FRONT" | "LICENSE_BACK" | "VEHICLE_REGISTRATION"
  | "BUSINESS_REGISTRATION" | "EIN_LETTER" | "OWNER_ID"
  | "TCP_PERMIT" | "COMMERCIAL_INSURANCE";

type DocumentInfo = {
  /** Short name, e.g. for "View …" links. */
  label: string;
  /** What to upload, shown in the empty drop zone. */
  prompt: string;
  /** Photos only (no PDF); the selfie also offers the camera. */
  imageOnly?: boolean;
  camera?: boolean;
};

export const DOCUMENTS: Record<DocumentType, DocumentInfo> = {
  SELFIE: { label: "selfie", prompt: "A clear photo of your face", imageOnly: true, camera: true },
  INSURANCE: { label: "insurance", prompt: "Drop your insurance card or policy page here, or" },
  LICENSE_FRONT: { label: "license (front)", prompt: "Drop a photo of the front of your license here, or" },
  LICENSE_BACK: { label: "license (back)", prompt: "Drop a photo of the back of your license here, or" },
  VEHICLE_REGISTRATION: { label: "vehicle registration", prompt: "Drop your vehicle registration here, or" },
  BUSINESS_REGISTRATION: { label: "business registration", prompt: "Drop your articles of organization, certificate of formation or business license here, or" },
  EIN_LETTER: { label: "EIN letter", prompt: "Drop your IRS EIN letter (CP 575 or 147C) here, or" },
  OWNER_ID: { label: "owner ID", prompt: "Drop a photo of your driver's license or passport here, or" },
  TCP_PERMIT: { label: "TCP permit", prompt: "Drop your CPUC TCP permit here, or" },
  COMMERCIAL_INSURANCE: { label: "commercial insurance", prompt: "Drop your commercial auto insurance certificate or policy page here, or" },
};

/** Which documents each role may upload. */
export const ROLE_DOCUMENTS = {
  driver: ["SELFIE", "INSURANCE", "LICENSE_FRONT", "LICENSE_BACK", "VEHICLE_REGISTRATION", "TCP_PERMIT", "COMMERCIAL_INSURANCE"],
  provider: ["SELFIE", "INSURANCE", "BUSINESS_REGISTRATION", "EIN_LETTER", "OWNER_ID", "TCP_PERMIT"],
} as const satisfies Record<string, readonly DocumentType[]>;

export const contentTypesFor = (type: DocumentType) => (DOCUMENTS[type].imageOnly ? IMAGE_TYPES : DOCUMENT_CONTENT_TYPES);
