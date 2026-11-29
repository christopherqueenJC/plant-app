import { useEffect, useState } from "react";

const API_URL = "http://localhost:3000";

const emptyPlant = {
  name: "",
  scientificName: "",
  description: "",
  sunlight: "",
  soil: "",
  water: "",
  height: "",
  bloomSeason: "",
  nativeRange: "",
  wildlifeBenefits: "",
  image: ""
};

function AdminPanel() {
  const [authenticated, setAuthenticated] = useState(false);
  const [checkingLogin, setCheckingLogin] = useState(true);
  const [email, setEmail] = useState("admin@nativeplants.com");
  const [password, setPassword] = useState("");
  const [plants, setPlants] = useState([]);
  const [form, setForm] = useState(emptyPlant);
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  // Check whether the administrator is already logged in
  useEffect(() => {
    async function checkLogin() {
      try {
        const response = await fetch(`${API_URL}/admin/me`, {
          credentials: "include"
        });

        if (response.ok) {
          setAuthenticated(true);
        }
      } catch (error) {
        console.error("Login check failed:", error);
      } finally {
        setCheckingLogin(false);
      }
    }

    checkLogin();
  }, []);

  // Load plant records after login
  useEffect(() => {
    if (authenticated) {
      loadPlants();
    }
  }, [authenticated]);

  async function loadPlants() {
    try {
      setLoading(true);

      const response = await fetch(`${API_URL}/admin/plants`, {
        credentials: "include"
      });

      if (response.status === 401) {
        setAuthenticated(false);
        setMessage("Your login expired. Please log in again.");
        return;
      }

      if (!response.ok) {
        throw new Error("Could not load plant records");
      }

      const data = await response.json();
      setPlants(data);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleLogin(event) {
    event.preventDefault();
    setMessage("");

    try {
      const response = await fetch(`${API_URL}/admin/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        credentials: "include",
        body: JSON.stringify({ email, password })
      });

      const data = await response.json();

      if (!response.ok) {
        setMessage(data.message || "Login failed");
        return;
      }

      setPassword("");
      setAuthenticated(true);
      setMessage("Login successful");
    } catch (error) {
      setMessage("Could not connect to the server");
    }
  }

  async function handleLogout() {
    try {
      await fetch(`${API_URL}/admin/logout`, {
        method: "POST",
        credentials: "include"
      });
    } finally {
      setAuthenticated(false);
      setPlants([]);
      setShowForm(false);
      setMessage("You have logged out");
    }
  }

  function handleInputChange(event) {
    const { name, value } = event.target;

    setForm((previousForm) => ({
      ...previousForm,
      [name]: value
    }));
  }

  function startAddPlant() {
    setEditingId(null);
    setForm(emptyPlant);
    setShowForm(true);
    setMessage("");
  }

  function startEditPlant(plant) {
    setEditingId(plant.id);

    setForm({
      name: plant.name || "",
      scientificName: plant.scientificName || "",
      description: plant.description || "",
      sunlight: plant.sunlight || "",
      soil: plant.soil || "",
      water: plant.water || "",
      height: plant.height || "",
      bloomSeason: plant.bloomSeason || "",
      nativeRange: plant.nativeRange || "",
      wildlifeBenefits: Array.isArray(plant.wildlifeBenefits)
        ? plant.wildlifeBenefits.join("\n")
        : "",
      image: plant.image || ""
    });

    setShowForm(true);
    setMessage("");
  }

  function cancelForm() {
    setShowForm(false);
    setEditingId(null);
    setForm(emptyPlant);
  }

  async function handleSavePlant(event) {
    event.preventDefault();
    setMessage("");

    const plantData = {
      ...form,
      wildlifeBenefits: form.wildlifeBenefits
        .split("\n")
        .map((benefit) => benefit.trim())
        .filter(Boolean)
    };

    const isEditing = Boolean(editingId);

    const url = isEditing
      ? `${API_URL}/plants/${editingId}`
      : `${API_URL}/plants`;

    try {
      const response = await fetch(url, {
        method: isEditing ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json"
        },
        credentials: "include",
        body: JSON.stringify(plantData)
      });

      const data = await response.json();

      if (!response.ok) {
        setMessage(data.message || "Could not save plant");
        return;
      }

      setMessage(
        isEditing
          ? "Plant updated successfully"
          : "Plant added successfully"
      );

      cancelForm();
      await loadPlants();
    } catch (error) {
      setMessage("Could not connect to the server");
    }
  }

  async function handleDeletePlant(plant) {
    const confirmed = window.confirm(
      `Are you sure you want to delete ${plant.name}?`
    );

    if (!confirmed) {
      return;
    }

    try {
      const response = await fetch(
        `${API_URL}/plants/${plant.id}`,
        {
          method: "DELETE",
          credentials: "include"
        }
      );

      const data = await response.json();

      if (!response.ok) {
        setMessage(data.message || "Could not delete plant");
        return;
      }

      setMessage(`${plant.name} was deleted`);
      await loadPlants();
    } catch (error) {
      setMessage("Could not connect to the server");
    }
  }

  if (checkingLogin) {
    return <p>Checking administrator login...</p>;
  }

  if (!authenticated) {
    return (
      <section className="admin-panel">
        <h2>Administrator Login</h2>

        <form onSubmit={handleLogin}>
          <label htmlFor="admin-email">Email</label>
          <input
            id="admin-email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />

          <label htmlFor="admin-password">Password</label>
          <input
            id="admin-password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />

          <button type="submit">Log In</button>
        </form>

        {message && <p role="status">{message}</p>}
      </section>
    );
  }

  return (
    <section className="admin-panel">
      <div className="admin-header">
        <h2>Plant Administration</h2>
        <button type="button" onClick={handleLogout}>
          Log Out
        </button>
      </div>

      <p>Manage the plant records in your database.</p>

      {message && <p role="status">{message}</p>}

      {!showForm && (
        <button type="button" onClick={startAddPlant}>
          Add New Plant
        </button>
      )}

      {showForm && (
        <form onSubmit={handleSavePlant} className="admin-plant-form">
          <h3>{editingId ? "Edit Plant" : "Add Plant"}</h3>

          <label htmlFor="plant-name">Plant Name *</label>
          <input
            id="plant-name"
            name="name"
            value={form.name}
            onChange={handleInputChange}
            required
          />

          <label htmlFor="scientific-name">Scientific Name *</label>
          <input
            id="scientific-name"
            name="scientificName"
            value={form.scientificName}
            onChange={handleInputChange}
            required
          />

          <label htmlFor="description">Description</label>
          <textarea
            id="description"
            name="description"
            value={form.description}
            onChange={handleInputChange}
          />

          <label htmlFor="sunlight">Sunlight</label>
          <input
            id="sunlight"
            name="sunlight"
            value={form.sunlight}
            onChange={handleInputChange}
          />

          <label htmlFor="soil">Soil</label>
          <input
            id="soil"
            name="soil"
            value={form.soil}
            onChange={handleInputChange}
          />

          <label htmlFor="water">Water</label>
          <input
            id="water"
            name="water"
            value={form.water}
            onChange={handleInputChange}
          />

          <label htmlFor="height">Height</label>
          <input
            id="height"
            name="height"
            value={form.height}
            onChange={handleInputChange}
          />

          <label htmlFor="bloom-season">Bloom Season</label>
          <input
            id="bloom-season"
            name="bloomSeason"
            value={form.bloomSeason}
            onChange={handleInputChange}
          />

          <label htmlFor="native-range">Native Range</label>
          <input
            id="native-range"
            name="nativeRange"
            value={form.nativeRange}
            onChange={handleInputChange}
          />

          <label htmlFor="wildlife-benefits">
            Wildlife Benefits (one per line)
          </label>
          <textarea
            id="wildlife-benefits"
            name="wildlifeBenefits"
            value={form.wildlifeBenefits}
            onChange={handleInputChange}
          />

          <label htmlFor="plant-image">Image URL</label>
          <input
            id="plant-image"
            name="image"
            value={form.image}
            onChange={handleInputChange}
          />

          <button type="submit">
            {editingId ? "Save Changes" : "Add Plant"}
          </button>

          <button type="button" onClick={cancelForm}>
            Cancel
          </button>
        </form>
      )}

      <h3>Plant Records ({plants.length})</h3>

      {loading && <p>Loading plants...</p>}

      {!loading && plants.length === 0 && (
        <p>No plant records found.</p>
      )}

      <div className="admin-plant-list">
        {plants.map((plant) => (
          <article className="admin-plant-item" key={plant.id}>
            <div>
              <h4>{plant.name}</h4>
              <p>
                <em>{plant.scientificName}</em>
              </p>
            </div>

            <button
              type="button"
              onClick={() => startEditPlant(plant)}
            >
              Edit
            </button>

            <button
              type="button"
              onClick={() => handleDeletePlant(plant)}
            >
              Delete
            </button>
          </article>
        ))}
      </div>
    </section>
  );
}

export default AdminPanel;