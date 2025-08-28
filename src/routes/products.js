import express from "express";
import multer from "multer";
import Product from "../models/Product.js";
import { protect, adminOnly } from "../middleware/auth.js";

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 },
}); // 2MB per image

// Public: list products (without image buffers to reduce payload)
router.get("/", async (req, res) => {
  const products = await Product.find({}, { images: 0 }).sort("-createdAt");
  res.json(products);
});

// Public: get single product (meta only)
// Public: get single product (meta only, without raw images)
router.get("/:id", async (req, res) => {
  try {
    // fetch product without images
    const product = await Product.findById(req.params.id)
      .select("-images") // 👈 explicitly exclude images field
      .lean();

    if (!product) return res.status(404).json({ error: "Not found" });

    // fetch images count separately
    const countProduct = await Product.findById(req.params.id).select("images");
    const imagesCount = countProduct?.images?.length || 0;

    res.json({
      ...product,
      imagesCount, // 👈 now you only send count, not raw buffers
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Public: get product image by index
router.get("/:id/image/:idx", async (req, res) => {
  const p = await Product.findById(req.params.id);
  if (!p) return res.status(404).send("Not found");
  const idx = Number(req.params.idx);
  const img = p.images?.[idx];
  if (!img) return res.status(404).send("Image not found");
  res.set("Content-Type", img.contentType || "image/jpeg");
  res.send(img.data);
});

// Admin: create product with multiple images
router.post(
  "/",
  protect,
  adminOnly,
  upload.array("images", 6),
  async (req, res) => {
    const { title, description, price } = req.body;
    const images = (req.files || []).map((f) => ({
      data: f.buffer,
      contentType: f.mimetype,
    }));
    const p = await Product.create({ title, description, price, images });
    res.status(201).json(p);
  }
);

// Admin: update product (can re-upload images)
router.put(
  "/:id",
  protect,
  adminOnly,
  upload.array("images", 6),
  async (req, res) => {
    const { title, description, price } = req.body;
    const update = { title, description, price };
    if (req.files && req.files.length) {
      update.images = req.files.map((f) => ({
        data: f.buffer,
        contentType: f.mimetype,
      }));
    }
    const p = await Product.findByIdAndUpdate(req.params.id, update, {
      new: true,
    });
    if (!p) return res.status(404).json({ message: "Not found" });
    res.json(p);
  }
);

// Admin: delete product
router.delete("/:id", protect, adminOnly, async (req, res) => {
  const p = await Product.findByIdAndDelete(req.params.id);
  if (!p) return res.status(404).json({ message: "Not found" });
  res.json({ message: "Deleted" });
});

export default router;
