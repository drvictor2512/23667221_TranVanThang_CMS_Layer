const Content = require("../models/Content");

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const listPublic = async (req, res) => {
  try {
    const items = await Content.find({ status: "published" })
      .select("title body media publishedAt author")
      .populate("author", "name role")
      .sort({ publishedAt: -1, updatedAt: -1 });

    return res.json({ items });
  } catch (error) {
    return res.status(500).json({ message: "Failed to load content" });
  }
};

const listContent = async (req, res) => {
  try {
    const query = {};
    const { status, author, q } = req.query || {};

    if (status && ["draft", "review", "published"].includes(status)) {
      query.status = status;
    }

    if (author) {
      query.author = author;
    }

    if (req.user.role === "viewer") {
      query.status = "published";
    }

    if (q) {
      const safe = escapeRegex(String(q).trim());
      if (safe) {
        const regex = new RegExp(safe, "i");
        query.$or = [{ title: regex }, { body: regex }];
      }
    }

    const items = await Content.find(query)
      .select("-versions")
      .populate("author", "name role")
      .sort({ updatedAt: -1 });

    return res.json({ items });
  } catch (error) {
    return res.status(500).json({ message: "Failed to load content" });
  }
};

const getContent = async (req, res) => {
  try {
    const content = await Content.findById(req.params.id).populate("author", "name role");
    if (!content) {
      return res.status(404).json({ message: "Content not found" });
    }

    if (req.user.role === "viewer" && content.status !== "published") {
      return res.status(403).json({ message: "Forbidden" });
    }

    return res.json({ content });
  } catch (error) {
    return res.status(500).json({ message: "Failed to load content" });
  }
};

const createContent = async (req, res) => {
  try {
    const { title, body, media } = req.body || {};
    if (!title || !body) {
      return res.status(400).json({ message: "title and body are required" });
    }

    const mediaList = Array.isArray(media) ? media : [];

    const content = await Content.create({
      title,
      body,
      media: mediaList,
      author: req.user._id,
    });

    return res.status(201).json({ content });
  } catch (error) {
    return res.status(500).json({ message: "Failed to create content" });
  }
};

const updateContent = async (req, res) => {
  try {
    const { title, body, media } = req.body || {};
    const content = await Content.findById(req.params.id);

    if (!content) {
      return res.status(404).json({ message: "Content not found" });
    }

    const hasTitle = typeof title === "string" && title.trim().length > 0;
    const hasBody = typeof body === "string" && body.trim().length > 0;
    const hasMedia = media !== undefined;

    if (!hasTitle && !hasBody && !hasMedia) {
      return res.status(400).json({ message: "No valid updates provided" });
    }

    if (hasMedia && !Array.isArray(media)) {
      return res.status(400).json({ message: "media must be an array" });
    }

    content.versions.push({
      title: content.title,
      body: content.body,
      media: content.media,
      updatedAt: new Date(),
      updatedBy: req.user._id,
    });

    if (hasTitle) {
      content.title = title.trim();
    }

    if (hasBody) {
      content.body = body;
    }

    if (hasMedia) {
      content.media = media;
    }

    if (content.status === "published" || content.status === "review") {
      content.status = "draft";
      content.publishedAt = null;
      content.publishedBy = null;
    }

    await content.save();

    return res.json({ content });
  } catch (error) {
    return res.status(500).json({ message: "Failed to update content" });
  }
};

const submitForReview = async (req, res) => {
  try {
    const content = await Content.findById(req.params.id);
    if (!content) {
      return res.status(404).json({ message: "Content not found" });
    }

    if (content.status !== "draft") {
      return res.status(400).json({ message: "Only draft content can be submitted" });
    }

    content.status = "review";
    await content.save();

    return res.json({ content });
  } catch (error) {
    return res.status(500).json({ message: "Failed to submit content" });
  }
};

const publishContent = async (req, res) => {
  try {
    const content = await Content.findById(req.params.id);
    if (!content) {
      return res.status(404).json({ message: "Content not found" });
    }

    if (content.status !== "review") {
      return res.status(400).json({ message: "Only content in review can be published" });
    }

    content.status = "published";
    content.publishedAt = new Date();
    content.publishedBy = req.user._id;
    await content.save();

    return res.json({ content });
  } catch (error) {
    return res.status(500).json({ message: "Failed to publish content" });
  }
};

const unpublishContent = async (req, res) => {
  try {
    const content = await Content.findById(req.params.id);
    if (!content) {
      return res.status(404).json({ message: "Content not found" });
    }

    if (content.status !== "published") {
      return res.status(400).json({ message: "Content is not published" });
    }

    content.status = "draft";
    content.publishedAt = null;
    content.publishedBy = null;
    await content.save();

    return res.json({ content });
  } catch (error) {
    return res.status(500).json({ message: "Failed to unpublish content" });
  }
};

const listVersions = async (req, res) => {
  try {
    const content = await Content.findById(req.params.id).select("versions");
    if (!content) {
      return res.status(404).json({ message: "Content not found" });
    }

    return res.json({ versions: content.versions || [] });
  } catch (error) {
    return res.status(500).json({ message: "Failed to load versions" });
  }
};

module.exports = {
  listPublic,
  listContent,
  getContent,
  createContent,
  updateContent,
  submitForReview,
  publishContent,
  unpublishContent,
  listVersions,
};
