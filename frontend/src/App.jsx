import { useEffect, useState } from "react";
import { Navigate, NavLink, Route, Routes, useNavigate } from "react-router-dom";

import { api, clearToken, getToken, setToken } from "./api";
import Form from "./Form";

const email = { name: "email", label: "Email", type: "email", autoComplete: "email" };
const newPassword = {
  name: "newPassword",
  label: "New password",
  type: "password",
  minLength: 8,
  autoComplete: "new-password",
  hint: "At least 8 characters, with upper and lower case, a digit and a symbol.",
};

function Home() {
  const [status, setStatus] = useState("checking…");

  useEffect(() => {
    api("/health/ready").then(
      () => setStatus("healthy"),
      () => setStatus("unavailable")
    );
  }, []);

  return (
    <>
      <h1>Microservices CI/CD Stack</h1>
      <p className="lead">
        A small sign-up and login app. The work is in how it is built, tested
        and deployed.
      </p>
      <ul className="list-group narrow">
        <li className="list-group-item">NGINX proxy → React frontend</li>
        <li className="list-group-item">NGINX proxy → Express API → MongoDB</li>
        <li className="list-group-item">
          API and database: <strong>{status}</strong>
        </li>
      </ul>
    </>
  );
}

function Register() {
  const navigate = useNavigate();
  return (
    <Form
      title="Register"
      submitLabel="Create account"
      fields={[
        { name: "name", label: "Name", minLength: 2, maxLength: 40, autoComplete: "name" },
        email,
        { ...newPassword, name: "password", label: "Password" },
      ]}
      onSubmit={async (values) => {
        await api("/user/signup", values);
        navigate("/login");
      }}
    />
  );
}

function Login({ onLogin }) {
  return (
    <Form
      title="Log in"
      submitLabel="Log in"
      fields={[
        email,
        { name: "password", label: "Password", type: "password", autoComplete: "current-password" },
      ]}
      onSubmit={async (values) => {
        const { token, user } = await api("/user/login", values);
        setToken(token);
        onLogin(user);
      }}
    />
  );
}

function Profile({ user }) {
  return (
    <>
      <p>
        Signed in as <strong>{user.name}</strong> ({user.email})
      </p>
      <Form
        title="Change password"
        submitLabel="Change password"
        fields={[
          {
            name: "currentPassword",
            label: "Current password",
            type: "password",
            autoComplete: "current-password",
          },
          newPassword,
        ]}
        onSubmit={async (values) => {
          await api("/user/update-password", values);
          return "Password changed.";
        }}
      />
    </>
  );
}

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(getToken()));

  // After a page reload, ask the API who the saved token belongs to.
  useEffect(() => {
    if (!getToken()) return;
    api("/user/profile")
      .then((data) => setUser(data.user))
      .catch((error) => {
        if (error.status === 401) clearToken();
      })
      .finally(() => setLoading(false));
  }, []);

  function logOut() {
    clearToken();
    setUser(null);
  }

  if (loading) return null;

  return (
    <>
      <nav className="navbar navbar-dark bg-dark px-3">
        <NavLink className="navbar-brand" to="/">
          CI/CD Stack
        </NavLink>
        <div className="d-flex gap-3">
          {user ? (
            <>
              <NavLink to="/profile">Profile</NavLink>
              <button className="btn btn-link p-0" onClick={logOut}>
                Log out
              </button>
            </>
          ) : (
            <>
              <NavLink to="/login">Log in</NavLink>
              <NavLink to="/register">Register</NavLink>
            </>
          )}
        </div>
      </nav>
      <main className="container py-5">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route
            path="/login"
            element={user ? <Navigate to="/profile" replace /> : <Login onLogin={setUser} />}
          />
          <Route
            path="/register"
            element={user ? <Navigate to="/profile" replace /> : <Register />}
          />
          <Route
            path="/profile"
            element={user ? <Profile user={user} /> : <Navigate to="/login" replace />}
          />
          <Route path="*" element={<p>Page not found.</p>} />
        </Routes>
      </main>
    </>
  );
}
