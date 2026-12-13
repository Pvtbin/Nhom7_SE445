import mongoose from 'mongoose';

const budgetSchema = new mongoose.Schema(
  {
    month: {
      type: String,
      required: true,
      match: /^\d{4}-(0[1-9]|1[0-2])$/,
    },
    category: {
      type: String,
      required: true,
      trim: true,
      maxlength: 40,
    },
    limit: {
      type: Number,
      required: true,
      min: 1,
      max: 1_000_000_000_000,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

budgetSchema.index({ month: 1, category: 1 }, { unique: true });

budgetSchema.set('toJSON', {
  virtuals: true,
  transform: (_doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    return ret;
  },
});

export const Budget = mongoose.model('Budget', budgetSchema);
