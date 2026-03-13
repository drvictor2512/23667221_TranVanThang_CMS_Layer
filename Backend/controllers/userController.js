const User = require("../models/User");

const listUsers = async (req, res) => {
  try {
    const users = await User.find().select("-passwordHash").sort({ createdAt: -1 });
    return res.json({ users });
  } catch (error) {
    return res.status(500).json({ message: "Failed to load users" });
  }
};

const getMe = (req, res) => {
  return res.json({ user: req.user });
};

const updateRole = async (req, res) => {
  try {
    const { role } = req.body || {};
    const allowed = ["admin", "editor", "viewer"];

    if (!allowed.includes(role)) {
      return res.status(400).json({ message: "Invalid role" });
    }

    const user = await User.findById(req.params.id).select("-passwordHash");
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    user.role = role;
    await user.save();

    return res.json({
      user: { id: user._id, name: user.name, email: user.email, role: user.role },
    });
  } catch (error) {
    return res.status(500).json({ message: "Failed to update role" });
  }
};

module.exports = {
  listUsers,
  getMe,
  updateRole,
};
