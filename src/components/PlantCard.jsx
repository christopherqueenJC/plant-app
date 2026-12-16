function PlantCard(props) {
  return (
    <div className="plant-card">
      <h3>
        <button
          type="button"
          className="plant-name-button"
          onClick={props.onView}
        >
          {props.name}
        </button>
      </h3>

      <p><em>{props.scientificName}</em></p>
      <p>Height: {props.height}</p>
      <p>Sunlight: {props.sunlight}</p>
      <p>Soil Type: {props.soilType}</p>
      <p>Bloom Season: {props.season}</p>

      <button
        type="button"
        className="favorite-button"
        onClick={props.onFavorite}
        aria-label={props.isFavorite ? "Remove from favorites" : "Add to favorites"}
      >
        {props.isFavorite ? "♥ Remove Favorite" : "♡ Add to Favorites"}
      </button>

      <button
        type="button"
        onClick={props.onEdit}
      >
        Edit
      </button>

      <button
        type="button"
        onClick={props.onDelete}
      >
        Delete
      </button>
    </div>
  );
}

export default PlantCard;