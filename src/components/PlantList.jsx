import { useState, useEffect } from "react";
import PlantCard from "./PlantCard";

function PlantList() {
  const [plants, setPlants] = useState([]);
  const [selectedPlant, setSelectedPlant] = useState(null);

  const [search, setSearch] = useState("");
  const [sunlight, setSunlight] = useState("All");
  const [soilType, setSoilType] = useState("All");
  const [season, setSeason] = useState("All");

  const [sortOrder, setSortOrder] = useState("az");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [favorites, setFavorites] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("plantFavorites")) || [];
    } catch {
      return [];
    }
  });

  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);

  const [currentPage, setCurrentPage] = useState(1);
  const plantsPerPage = 6;

  const [editingPlant, setEditingPlant] = useState(null);
  const [showForm, setShowForm] = useState(false);

  const emptyForm = {
    name: "",
    scientificName: "",
    description: "",
    sunlight: "",
    soil: "",
    water: "",
    height: "",
    bloomSeason: "",
    nativeRange: ""
  };

  const [formData, setFormData] = useState(emptyForm);

  useEffect(() => {
    localStorage.setItem("plantFavorites", JSON.stringify(favorites));
  }, [favorites]);

  // Load plants from MongoDB
  async function loadPlants() {
    try {
      setLoading(true);
      setError("");

      const response = await fetch("http://localhost:3000/plants");

      if (!response.ok) {
        throw new Error(
          `Unable to retrieve plants. Server returned ${response.status}.`
        );
      }

      const data = await response.json();

      if (!Array.isArray(data)) {
        throw new Error("The server returned an unexpected response.");
      }

      setPlants(data);
    } catch (error) {
      console.error("Error loading plants:", error);

      setError(
        "Unable to load plants. Make sure the backend server is running, then try again."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadPlants();
  }, []);

  useEffect(() => {
    setCurrentPage(1);
  }, [search, sunlight, soilType, season, sortOrder, showFavoritesOnly]);

  // Update form fields
  function handleChange(event) {
    const { name, value } = event.target;

    setFormData({
      ...formData,
      [name]: value
    });
  }

  // Open form for a new plant
  function handleAddClick() {
    setEditingPlant(null);
    setFormData(emptyForm);
    setShowForm(true);
  }

  // Open form for editing
  function handleEdit(plant) {
    setEditingPlant(plant);

    setFormData({
      name: plant.name || "",
      scientificName: plant.scientificName || "",
      description: plant.description || "",
      sunlight: plant.sunlight || "",
      soil: plant.soil || "",
      water: plant.water || "",
      height: plant.height || "",
      bloomSeason: plant.bloomSeason || "",
      nativeRange: plant.nativeRange || ""
    });

    setShowForm(true);
  }

  // Add or update a plant
  async function handleSubmit(event) {
    event.preventDefault();

    try {
      setError("");

      const isEditing = editingPlant !== null;

      const url = isEditing
        ? `http://localhost:3000/plants/${editingPlant.id || editingPlant._id}`
        : "http://localhost:3000/plants";

      const response = await fetch(url, {
        method: isEditing ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(formData)
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Could not save plant.");
      }

      setShowForm(false);
      setEditingPlant(null);
      setFormData(emptyForm);

      await loadPlants();

      alert(
        isEditing
          ? "Plant updated successfully!"
          : "Plant added successfully!"
      );
    } catch (error) {
      setError(error.message || "Something went wrong while saving the plant.");
    }
  }

  // Delete a plant
  async function handleDelete(id) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this plant?"
    );

    if (!confirmed) {
      return;
    }

    try {
      setError("");

      const response = await fetch(
        `http://localhost:3000/plants/${id}`,
        {
          method: "DELETE"
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Could not delete plant.");
      }

      await loadPlants();

      alert("Plant deleted successfully!");
    } catch (error) {
      setError(error.message || "Something went wrong while deleting the plant.");
    }
  }

  // Add or remove favorites
  function toggleFavorite(id) {
    const plantId = String(id);

    setFavorites((previousFavorites) => {
      if (previousFavorites.includes(plantId)) {
        return previousFavorites.filter(
          (favoriteId) => favoriteId !== plantId
        );
      }

      return [...previousFavorites, plantId];
    });
  }

  // Search and filter plants
  const filteredPlants = plants.filter(function (plant) {
    const searchText = search.toLowerCase();

    const matchesName =
      plant.name?.toLowerCase().includes(searchText) ||
      plant.scientificName?.toLowerCase().includes(searchText);

    const matchesSunlight =
      sunlight === "All" ||
      (sunlight === "Partial Sun"
        ? plant.sunlight?.toLowerCase().includes("partial")
        : plant.sunlight?.toLowerCase().includes(sunlight.toLowerCase()));

    const matchesSoil =
      soilType === "All" ||
      plant.soil?.toLowerCase().includes(soilType.toLowerCase());

    const matchesSeason =
      season === "All" || plant.bloomSeason === season;

    const plantId = String(plant.id || plant._id);

    const matchesFavorites =
      !showFavoritesOnly || favorites.includes(plantId);

    return (
      matchesName &&
      matchesSunlight &&
      matchesSoil &&
      matchesSeason &&
      matchesFavorites
    );
  });

  // Sort plants alphabetically
  const sortedPlants = [...filteredPlants].sort(function (a, b) {
    const nameA = (a.name || "").toLowerCase();
    const nameB = (b.name || "").toLowerCase();

    if (sortOrder === "az") {
      return nameA.localeCompare(nameB);
    }

    return nameB.localeCompare(nameA);
  });

  // Pagination
  const totalPages = Math.max(
    1,
    Math.ceil(sortedPlants.length / plantsPerPage)
  );

  const currentPageSafe = Math.min(currentPage, totalPages);

  const startIndex = (currentPageSafe - 1) * plantsPerPage;

  const currentPlants = sortedPlants.slice(
    startIndex,
    startIndex + plantsPerPage
  );

  // Reset filters
  function resetFilters() {
    setSearch("");
    setSunlight("All");
    setSoilType("All");
    setSeason("All");
    setSortOrder("az");
    setShowFavoritesOnly(false);
    setCurrentPage(1);
  }

  // Individual plant detail view
  if (selectedPlant) {
    return (
      <main className="plant-details">
        <button
          type="button"
          onClick={() => setSelectedPlant(null)}
        >
          ← Back to Plant Directory
        </button>

        <h2>{selectedPlant.name}</h2>

        <p><em>{selectedPlant.scientificName}</em></p>

        <p>
          <strong>Description:</strong>{" "}
          {selectedPlant.description || "Not available"}
        </p>

        <p>
          <strong>Height:</strong>{" "}
          {selectedPlant.height || "Not available"}
        </p>

        <p>
          <strong>Sunlight:</strong>{" "}
          {selectedPlant.sunlight || "Not available"}
        </p>

        <p>
          <strong>Soil Type:</strong>{" "}
          {selectedPlant.soil || "Not available"}
        </p>

        <p>
          <strong>Water Requirements:</strong>{" "}
          {selectedPlant.water || "Not available"}
        </p>

        <p>
          <strong>Bloom Season:</strong>{" "}
          {selectedPlant.bloomSeason || "Not available"}
        </p>

        <p>
          <strong>Native Range:</strong>{" "}
          {selectedPlant.nativeRange || "Not available"}
        </p>
      </main>
    );
  }

  return (
    <main id="plants">
      <h2>Plant Directory</h2>

      <button type="button" onClick={handleAddClick}>
        Add New Plant
      </button>

      {showForm && (
        <form className="plant-form" onSubmit={handleSubmit}>
          <h3>{editingPlant ? "Edit Plant" : "Add New Plant"}</h3>

          <label>Plant Name</label>
          <input
            name="name"
            value={formData.name}
            onChange={handleChange}
            required
          />

          <label>Scientific Name</label>
          <input
            name="scientificName"
            value={formData.scientificName}
            onChange={handleChange}
            required
          />

          <label>Description</label>
          <textarea
            name="description"
            value={formData.description}
            onChange={handleChange}
          />

          <label>Sunlight</label>
          <input
            name="sunlight"
            value={formData.sunlight}
            onChange={handleChange}
            placeholder="Full Sun or Partial Sun"
          />

          <label>Soil Type</label>
          <input
            name="soil"
            value={formData.soil}
            onChange={handleChange}
          />

          <label>Water Requirements</label>
          <input
            name="water"
            value={formData.water}
            onChange={handleChange}
          />

          <label>Height</label>
          <input
            name="height"
            value={formData.height}
            onChange={handleChange}
          />

          <label>Bloom Season</label>
          <input
            name="bloomSeason"
            value={formData.bloomSeason}
            onChange={handleChange}
          />

          <label>Native Range</label>
          <input
            name="nativeRange"
            value={formData.nativeRange}
            onChange={handleChange}
          />

          <button type="submit">
            {editingPlant ? "Save Changes" : "Add Plant"}
          </button>

          <button
            type="button"
            onClick={() => {
              setShowForm(false);
              setEditingPlant(null);
              setFormData(emptyForm);
            }}
          >
            Cancel
          </button>
        </form>
      )}

      <div className="controls">
        <input
          type="text"
          placeholder="Search common or scientific name..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />

        <select
          value={sunlight}
          onChange={(event) => setSunlight(event.target.value)}
        >
          <option value="All">All Sunlight</option>
          <option value="Full Sun">Full Sun</option>
          <option value="Partial Sun">Partial Sun</option>
        </select>

        <select
          value={soilType}
          onChange={(event) => setSoilType(event.target.value)}
        >
          <option value="All">All Soil Types</option>
          <option value="Well-drained">Well-drained</option>
          <option value="Loamy">Loamy</option>
          <option value="Sandy">Sandy</option>
          <option value="Moist">Moist</option>
        </select>

        <select
          value={season}
          onChange={(event) => setSeason(event.target.value)}
        >
          <option value="All">All Seasons</option>
          <option value="Spring">Spring</option>
          <option value="Summer">Summer</option>
          <option value="Fall">Fall</option>
          <option value="Winter">Winter</option>
        </select>

        <label htmlFor="plant-sort">Sort plants:</label>

        <select
          id="plant-sort"
          value={sortOrder}
          onChange={(event) => setSortOrder(event.target.value)}
        >
          <option value="az">Name: A to Z</option>
          <option value="za">Name: Z to A</option>
        </select>

        <button
          type="button"
          onClick={() => setShowFavoritesOnly(!showFavoritesOnly)}
        >
          {showFavoritesOnly ? "Show All Plants" : "Show Favorites"}
        </button>

        <button type="button" onClick={resetFilters}>
          Reset Filters
        </button>
      </div>

      {loading && (
        <div className="plant-loading" role="status">
          <div className="loading-spinner"></div>
          <p>Loading plants from MongoDB...</p>
        </div>
      )}

      {!loading && error && (
        <div className="plant-error" role="alert">
          <p>{error}</p>

          <button type="button" onClick={loadPlants}>
            Try Again
          </button>
        </div>
      )}

      {!loading && !error && (
        <>
          <p>
            Showing {sortedPlants.length} of {plants.length} plants
          </p>

          <p>
            You have {favorites.length} favorite plant(s).
          </p>

          <div className="plant-list">
            {currentPlants.length > 0 ? (
              currentPlants.map(function (plant) {
                const plantId = String(plant.id || plant._id);

                return (
                  <PlantCard
                    key={plantId}
                    name={plant.name}
                    onView={() => setSelectedPlant(plant)}
                    scientificName={plant.scientificName}
                    height={plant.height}
                    sunlight={plant.sunlight}
                    soilType={plant.soil}
                    season={plant.bloomSeason}
                    isFavorite={favorites.includes(plantId)}
                    onFavorite={() => toggleFavorite(plantId)}
                    onEdit={() => handleEdit(plant)}
                    onDelete={() => handleDelete(plant.id || plant._id)}
                  />
                );
              })
            ) : (
              <p>
                {showFavoritesOnly
                  ? "You have no favorite plants yet."
                  : "No plants found. Try different search terms or filters."}
              </p>
            )}
          </div>

          {sortedPlants.length > plantsPerPage && (
            <div className="pagination">
              <button
                type="button"
                onClick={() => setCurrentPage(currentPageSafe - 1)}
                disabled={currentPageSafe === 1}
              >
                Previous
              </button>

              <span>
                Page {currentPageSafe} of {totalPages}
              </span>

              <button
                type="button"
                onClick={() => setCurrentPage(currentPageSafe + 1)}
                disabled={currentPageSafe === totalPages}
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </main>
  );
}

export default PlantList;