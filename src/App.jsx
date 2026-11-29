import { useState } from "react";

import Header from "./components/Header";
import Navigation from "./components/Navigation";
import PlantList from "./components/PlantList";
import NativePlantApi from "./components/NativePlantApi";
import AdminPanel from "./components/AdminPanel";
import Footer from "./components/Footer";

function App() {
  const [showAdmin, setShowAdmin] = useState(false);

  return (
    <div id="home">
      <Header />

      <button
        type="button"
        onClick={() => setShowAdmin((current) => !current)}
      >
        {showAdmin
          ? "Back to Plant Directory"
          : "Administrator Area"}
      </button>

      {showAdmin ? (
        <AdminPanel />
      ) : (
        <>
          <Navigation />
          <PlantList />
          <NativePlantApi />
        </>
      )}

      <Footer />
    </div>
  );
}

export default App;