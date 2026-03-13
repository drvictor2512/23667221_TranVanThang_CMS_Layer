import { useEffect, useMemo, useState } from "react";
import "./App.css";

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:3001";

const emptyDraft = {
  title: "",
  body: "",
  media: "",
};

const prettyDate = (value) => {
  if (!value) {
    return "-";
  }

  return new Date(value).toLocaleString("vi-VN", {
    hour12: false,
  });
};

function App() {
  const [token, setToken] = useState(localStorage.getItem("cms_token") || "");
  const [me, setMe] = useState(null);
  const [activeTab, setActiveTab] = useState("private");

  const [authForm, setAuthForm] = useState({
    name: "",
    email: "",
    password: "",
    role: "editor",
  });
  const [authMode, setAuthMode] = useState("login");

  const [draft, setDraft] = useState(emptyDraft);
  const [selectedId, setSelectedId] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const [publicItems, setPublicItems] = useState([]);
  const [privateItems, setPrivateItems] = useState([]);
  const [versions, setVersions] = useState([]);
  const [users, setUsers] = useState([]);

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const headers = useMemo(() => {
    if (!token) {
      return { "Content-Type": "application/json" };
    }

    return {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    };
  }, [token]);

  const notify = (text) => {
    setMessage(text);
    setError("");
  };

  const fail = (text) => {
    setError(text);
    setMessage("");
  };

  const clearNotice = () => {
    setError("");
    setMessage("");
  };

  const parseJson = async (response) => {
    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(data.message || "Request failed");
    }

    return data;
  };

  const fetchPublic = async () => {
    const response = await fetch(`${API_BASE}/api/content/public`);
    const data = await parseJson(response);
    setPublicItems(data.items || []);
  };

  const fetchMe = async () => {
    if (!token) {
      setMe(null);
      return;
    }

    const response = await fetch(`${API_BASE}/api/users/me`, { headers });
    const data = await parseJson(response);
    setMe(data.user);
  };

  const fetchPrivate = async () => {
    if (!token) {
      setPrivateItems([]);
      return;
    }

    const params = new URLSearchParams();
    if (statusFilter) {
      params.set("status", statusFilter);
    }
    if (search.trim()) {
      params.set("q", search.trim());
    }

    const query = params.toString();
    const response = await fetch(
      `${API_BASE}/api/content${query ? `?${query}` : ""}`,
      { headers }
    );
    const data = await parseJson(response);
    setPrivateItems(data.items || []);
  };

  const fetchVersions = async (id) => {
    if (!id || !token || !["admin", "editor"].includes(me?.role)) {
      setVersions([]);
      return;
    }

    const response = await fetch(`${API_BASE}/api/content/${id}/versions`, {
      headers,
    });
    const data = await parseJson(response);
    setVersions(data.versions || []);
  };

  const fetchUsers = async () => {
    if (!token || me?.role !== "admin") {
      setUsers([]);
      return;
    }

    const response = await fetch(`${API_BASE}/api/users`, { headers });
    const data = await parseJson(response);
    setUsers(data.users || []);
  };

  useEffect(() => {
    fetchPublic().catch((err) => fail(err.message));
  }, []);

  useEffect(() => {
    fetchMe().catch(() => {
      localStorage.removeItem("cms_token");
      setToken("");
      setMe(null);
    });
  }, [token, headers]);

  useEffect(() => {
    fetchPrivate().catch((err) => fail(err.message));
  }, [token, headers, search, statusFilter]);

  useEffect(() => {
    fetchUsers().catch((err) => fail(err.message));
  }, [token, headers, me?.role]);

  useEffect(() => {
    fetchVersions(selectedId).catch((err) => fail(err.message));
  }, [selectedId, token, headers, me?.role]);

  const onAuthSubmit = async (event) => {
    event.preventDefault();
    clearNotice();
    setLoading(true);

    try {
      const endpoint = authMode === "login" ? "login" : "register";
      const payload =
        authMode === "login"
          ? { email: authForm.email, password: authForm.password }
          : {
            name: authForm.name,
            email: authForm.email,
            password: authForm.password,
            role: authForm.role,
          };

      const response = await fetch(`${API_BASE}/api/auth/${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await parseJson(response);
      localStorage.setItem("cms_token", data.token);
      setToken(data.token);
      setMe(data.user);
      notify(`${authMode === "login" ? "Login" : "Register"} thành công`);
    } catch (err) {
      fail(err.message);
    } finally {
      setLoading(false);
    }
  };

  const logout = () => {
    localStorage.removeItem("cms_token");
    setToken("");
    setMe(null);
    setSelectedId("");
    setVersions([]);
    notify("Đã đăng xuất");
  };

  const saveContent = async (event) => {
    event.preventDefault();
    clearNotice();
    setLoading(true);

    try {
      const payload = {
        title: draft.title,
        body: draft.body,
        media: draft.media
          .split("\n")
          .map((line) => line.trim())
          .filter(Boolean),
      };

      const isEdit = Boolean(selectedId);
      const url = isEdit
        ? `${API_BASE}/api/content/${selectedId}`
        : `${API_BASE}/api/content`;

      const response = await fetch(url, {
        method: isEdit ? "PUT" : "POST",
        headers,
        body: JSON.stringify(payload),
      });
      const data = await parseJson(response);

      setDraft({
        title: data.content.title,
        body: data.content.body,
        media: (data.content.media || []).join("\n"),
      });
      setSelectedId(data.content._id);

      await fetchPrivate();
      await fetchVersions(data.content._id);
      notify(isEdit ? "Đã cập nhật nội dung" : "Đã tạo nội dung mới");
    } catch (err) {
      fail(err.message);
    } finally {
      setLoading(false);
    }
  };

  const triggerWorkflow = async (id, action) => {
    clearNotice();
    setLoading(true);

    try {
      const response = await fetch(`${API_BASE}/api/content/${id}/${action}`, {
        method: "POST",
        headers,
      });
      await parseJson(response);
      await fetchPrivate();
      await fetchPublic();
      notify(`Thao tác ${action} thành công`);
    } catch (err) {
      fail(err.message);
    } finally {
      setLoading(false);
    }
  };

  const pickContent = (item) => {
    setSelectedId(item._id);
    setDraft({
      title: item.title || "",
      body: item.body || "",
      media: (item.media || []).join("\n"),
    });
  };

  const clearEditor = () => {
    setSelectedId("");
    setDraft(emptyDraft);
    setVersions([]);
  };

  const updateUserRole = async (id, role) => {
    clearNotice();

    try {
      const response = await fetch(`${API_BASE}/api/users/${id}/role`, {
        method: "PATCH",
        headers,
        body: JSON.stringify({ role }),
      });

      await parseJson(response);
      await fetchUsers();
      notify("Cập nhật role thành công");
    } catch (err) {
      fail(err.message);
    }
  };

  const canEdit = ["admin", "editor"].includes(me?.role);
  const canPublish = me?.role === "admin";

  return (
    <div className="app-shell">
      <header className="hero-band">
        <p className="eyebrow">CMS Layered Stack</p>
        <h1>Content Studio</h1>
        <p className="subline">
          Quản lý nội dung, phân quyền và xuất bản từ một dashboard duy nhất.
        </p>
      </header>

      <main className="layout-grid">
        <section className="card auth-card">
          <div className="card-head">
            <h2>Tài khoản</h2>
            {me ? (
              <button className="ghost-btn" onClick={logout}>
                Đăng xuất
              </button>
            ) : null}
          </div>

          {me ? (
            <div className="profile-box">
              <p>
                <strong>{me.name}</strong>
              </p>
              <p>{me.email}</p>
              <p className={`role-pill role-${me.role}`}>{me.role}</p>
            </div>
          ) : (
            <form className="stack-form" onSubmit={onAuthSubmit}>
              <div className="tab-row">
                <button
                  type="button"
                  className={authMode === "login" ? "tab active" : "tab"}
                  onClick={() => setAuthMode("login")}
                >
                  Login
                </button>
                <button
                  type="button"
                  className={authMode === "register" ? "tab active" : "tab"}
                  onClick={() => setAuthMode("register")}
                >
                  Register
                </button>
              </div>

              {authMode === "register" ? (
                <label>
                  Họ tên
                  <input
                    value={authForm.name}
                    onChange={(event) =>
                      setAuthForm((prev) => ({ ...prev, name: event.target.value }))
                    }
                    required
                  />
                </label>
              ) : null}

              <label>
                Email
                <input
                  type="email"
                  value={authForm.email}
                  onChange={(event) =>
                    setAuthForm((prev) => ({ ...prev, email: event.target.value }))
                  }
                  required
                />
              </label>

              <label>
                Mật khẩu
                <input
                  type="password"
                  value={authForm.password}
                  onChange={(event) =>
                    setAuthForm((prev) => ({ ...prev, password: event.target.value }))
                  }
                  required
                />
              </label>

              {authMode === "register" ? (
                <label>
                  Role
                  <select
                    value={authForm.role}
                    onChange={(event) =>
                      setAuthForm((prev) => ({ ...prev, role: event.target.value }))
                    }
                  >
                    <option value="editor">editor</option>
                    <option value="viewer">viewer</option>
                    <option value="admin">admin</option>
                  </select>
                </label>
              ) : null}

              <button className="solid-btn" disabled={loading}>
                {loading ? "Đang xử lý..." : authMode === "login" ? "Đăng nhập" : "Tạo tài khoản"}
              </button>
            </form>
          )}

          <p className="api-hint">API: {API_BASE}</p>
        </section>

        <section className="card content-card">
          <div className="card-head">
            <h2>Nội dung</h2>
            <div className="tab-row compact">
              <button
                type="button"
                className={activeTab === "private" ? "tab active" : "tab"}
                onClick={() => setActiveTab("private")}
              >
                Workspace
              </button>
              <button
                type="button"
                className={activeTab === "public" ? "tab active" : "tab"}
                onClick={() => setActiveTab("public")}
              >
                Public Feed
              </button>
            </div>
          </div>

          {activeTab === "private" ? (
            <>
              <div className="toolbar">
                <input
                  placeholder="Tìm theo title/body"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
                <select
                  value={statusFilter}
                  onChange={(event) => setStatusFilter(event.target.value)}
                >
                  <option value="">Tất cả trạng thái</option>
                  <option value="draft">draft</option>
                  <option value="review">review</option>
                  <option value="published">published</option>
                </select>
              </div>

              <div className="content-list">
                {privateItems.map((item) => (
                  <article
                    key={item._id}
                    className={selectedId === item._id ? "item selected" : "item"}
                    onClick={() => pickContent(item)}
                  >
                    <h3>{item.title}</h3>
                    <p>{item.body?.slice(0, 120) || "No content"}</p>
                    <div className="item-meta">
                      <span className={`role-pill role-${item.status}`}>{item.status}</span>
                      <span>{item.author?.name || "-"}</span>
                      <span>{prettyDate(item.updatedAt)}</span>
                    </div>
                    <div className="action-row">
                      <button
                        type="button"
                        className="mini-btn"
                        onClick={(event) => {
                          event.stopPropagation();
                          triggerWorkflow(item._id, "submit");
                        }}
                        disabled={!canEdit || item.status !== "draft"}
                      >
                        Submit
                      </button>
                      <button
                        type="button"
                        className="mini-btn"
                        onClick={(event) => {
                          event.stopPropagation();
                          triggerWorkflow(item._id, "publish");
                        }}
                        disabled={!canPublish || item.status !== "review"}
                      >
                        Publish
                      </button>
                      <button
                        type="button"
                        className="mini-btn"
                        onClick={(event) => {
                          event.stopPropagation();
                          triggerWorkflow(item._id, "unpublish");
                        }}
                        disabled={!canPublish || item.status !== "published"}
                      >
                        Unpublish
                      </button>
                    </div>
                  </article>
                ))}

                {!token ? <p className="empty-text">Login để xem workspace riêng.</p> : null}
                {token && privateItems.length === 0 ? (
                  <p className="empty-text">Chưa có nội dung phù hợp bộ lọc.</p>
                ) : null}
              </div>
            </>
          ) : (
            <div className="content-list public">
              {publicItems.map((item) => (
                <article key={item._id} className="item public-item">
                  <h3>{item.title}</h3>
                  <p>{item.body}</p>
                  <div className="item-meta">
                    <span>{item.author?.name || "-"}</span>
                    <span>{prettyDate(item.publishedAt)}</span>
                  </div>
                </article>
              ))}
              {publicItems.length === 0 ? (
                <p className="empty-text">Public feed chưa có nội dung.</p>
              ) : null}
            </div>
          )}
        </section>

        <section className="card editor-card">
          <div className="card-head">
            <h2>Trình soạn thảo</h2>
            <button className="ghost-btn" onClick={clearEditor}>
              Bản mới
            </button>
          </div>

          <form className="stack-form" onSubmit={saveContent}>
            <label>
              Tiêu đề
              <input
                value={draft.title}
                onChange={(event) =>
                  setDraft((prev) => ({ ...prev, title: event.target.value }))
                }
                required
              />
            </label>

            <label>
              Nội dung
              <textarea
                rows={8}
                value={draft.body}
                onChange={(event) =>
                  setDraft((prev) => ({ ...prev, body: event.target.value }))
                }
                required
              />
            </label>

            <label>
              Media URLs (mỗi dòng 1 link)
              <textarea
                rows={4}
                value={draft.media}
                onChange={(event) =>
                  setDraft((prev) => ({ ...prev, media: event.target.value }))
                }
              />
            </label>

            <button className="solid-btn" disabled={!canEdit || !token || loading}>
              {selectedId ? "Lưu bản cập nhật" : "Tạo nội dung"}
            </button>
          </form>

          <div className="versions-box">
            <h3>Lịch sử phiên bản</h3>
            {versions.length === 0 ? <p className="empty-text">Chưa có version.</p> : null}
            {versions.map((version, index) => (
              <article key={`${version.updatedAt}-${index}`} className="version-item">
                <p>
                  <strong>{version.title}</strong>
                </p>
                <p>{version.body?.slice(0, 90)}</p>
                <small>{prettyDate(version.updatedAt)}</small>
              </article>
            ))}
          </div>
        </section>

        {me?.role === "admin" ? (
          <section className="card users-card">
            <div className="card-head">
              <h2>User & Access</h2>
            </div>

            <div className="users-table">
              {users.map((user) => (
                <div key={user._id} className="user-row">
                  <div>
                    <p>{user.name}</p>
                    <small>{user.email}</small>
                  </div>
                  <select
                    value={user.role}
                    onChange={(event) => updateUserRole(user._id, event.target.value)}
                  >
                    <option value="admin">admin</option>
                    <option value="editor">editor</option>
                    <option value="viewer">viewer</option>
                  </select>
                </div>
              ))}
              {users.length === 0 ? <p className="empty-text">Không có user.</p> : null}
            </div>
          </section>
        ) : null}
      </main>

      {message ? <p className="notice success">{message}</p> : null}
      {error ? <p className="notice error">{error}</p> : null}
    </div>
  );
}

export default App;
