import mongoose from 'mongoose';

const imageSchema = new mongoose.Schema({
  data: Buffer,
  contentType: String
}, { _id: false });

const productSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: { type: String, required: true },
  price: { type: Number, required: true, min: 0 },
  images: [imageSchema]
}, { timestamps: true });

export default mongoose.model('Product', productSchema);
