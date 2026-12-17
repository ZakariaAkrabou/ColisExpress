//colis.model.ts
import mongoose, { Schema, Document } from "mongoose";
import crypto from "crypto";

export const COLIS_STATUSES = [
  'Ramassé',
  'En entrepôt',
  'En transit',
  'En bateau',
  'Annulé',
  'En retour',
  'En douane',
  'Grand entrepôt',
  'Livré',
] as const;

export type ColisStatus = (typeof COLIS_STATUSES)[number];

export interface IColis extends Document {
  senderName: string;
  senderPhone: string;
  receiverName: string;
  receiverPhone: string;
  fromCity: string;
  toCity: string;
  weight: number;
  price: number;
  quantity: number;
  orderInCommand: number;
  ncommand: string; // e.g. "1/2", "2/2"
  /** Public tracking number ("No colis"), e.g. CM7K4QX9AB. Unique and never renumbered. */
  noColis: string;
  isPaid: boolean;
  isADomicile: boolean;
  status: ColisStatus;
  date?: string;
  description?: string;
  image?: string;
  direction?: 'FR_TO_MA' | 'MA_TO_FR';
  createdAt: Date;
  updatedAt: Date;
}

const ColisSchema = new Schema<IColis>(
  {
    senderName: {
      type: String,
      required: [true, "Sender name is required"],
      trim: true,
    },
    senderPhone: {
      type: String,
      required: [true, "Sender phone is required"],
      trim: true,
    },
    receiverName: {
      type: String,
      required: [true, "Receiver name is required"],
      trim: true,
    },
    receiverPhone: {
      type: String,
      required: [true, "Receiver phone is required"],
      trim: true,
    },
    fromCity: {
      type: String,
      required: [true, "Departure city is required"],
      trim: true,
    },
    toCity: {
      type: String,
      required: [true, "Destination city is required"],
      trim: true,
    },
    weight: {
      type: Number,
      required: [true, "Weight is required"],
      min: [0, "Weight must be positive"],
    },
    price: {
      type: Number,
      required: [true, "Price is required"],
      min: [0, "Price must be positive"],
    },
    quantity: {
      type: Number,
      default: 1,
      min: [1, "Quantity must be at least 1"],
    },
    orderInCommand: {
      type: Number,
      default: 1,
      min: [1, "Order in command must be at least 1"],
    },
    ncommand: {
      type: String,
      required: [true, "ncommand is required"],
      trim: true,
    },
    noColis: {
      type: String,
      unique: true,
      sparse: true, // older colis get one at server start (see ensureColisNumbers)
      uppercase: true,
      trim: true,
    },
    isPaid: {
      type: Boolean,
      default: true,
    },
    isADomicile: {
      type: Boolean,
      default: true,
    },
    status: {
      type: String,
      enum: COLIS_STATUSES,
      default: 'Ramassé',
    },
    date: {
      type: String,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    image: {
      type: String,
      trim: true,
    },
    direction: {
      type: String,
      enum: ['FR_TO_MA', 'MA_TO_FR'],
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

/* ------------------------------------------------------------------ */
/* No colis (public tracking number)                                   */
/* ------------------------------------------------------------------ */
// No 0/O or 1/I so customers can read and type it without mistakes
const NO_COLIS_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
const NO_COLIS_PREFIX = "CM";
const NO_COLIS_LENGTH = 8;

/** Random (not sequential) so nobody can guess other customers' numbers. */
export const generateNoColis = (): string => {
  let code = NO_COLIS_PREFIX;
  for (let i = 0; i < NO_COLIS_LENGTH; i++) {
    code += NO_COLIS_ALPHABET[crypto.randomInt(NO_COLIS_ALPHABET.length)];
  }
  return code;
};

/** Normalizes what a customer types: "cm-7k4q x9ab" -> "CM7K4QX9AB". */
export const normalizeNoColis = (input: string): string =>
  input.toUpperCase().replace(/[^A-Z0-9]/g, "");

/** A No colis not used by any other colis yet. */
export const generateUniqueNoColis = async (): Promise<string> => {
  for (let attempt = 0; attempt < 10; attempt++) {
    const code = generateNoColis();
    const taken = await mongoose.model("Colis").exists({ noColis: code });
    if (!taken) return code;
  }
  throw new Error("Could not generate a unique No colis");
};

// Every new colis gets its No colis automatically
ColisSchema.pre("validate", async function () {
  if (!this.noColis) {
    this.noColis = await generateUniqueNoColis();
  }
});

const Colis = mongoose.model<IColis>("Colis", ColisSchema);

/** Gives a No colis to every colis created before this field existed. */
export const ensureColisNumbers = async (): Promise<number> => {
  const missing = await Colis.find(
    { $or: [{ noColis: { $exists: false } }, { noColis: null }, { noColis: "" }] },
    { _id: 1 }
  ).lean();

  for (const doc of missing) {
    const code = await generateUniqueNoColis();
    await Colis.updateOne({ _id: doc._id }, { $set: { noColis: code } });
  }
  return missing.length;
};

export default Colis;
export { Colis };
