"use strict";

const pageType = document.body.dataset.page;
const cardList = document.querySelector(".restaurant-list");
const searchInput = document.querySelector("#restaurant-search");
const storageKey = `restaurant-cards:${pageType}`;
const maxImageBytes = 2 * 1024 * 1024;
const fallbackSeedData = JSON.parse(`{
  "resto": [
    {"id":"resto-1","title":"Restaurant name","location":"City, Province","comment":"Your review goes here.","rating":0,"image":""},
    {"id":"resto-2","title":"Restaurant name","location":"City, Province","comment":"Your review goes here.","rating":0,"image":""},
    {"id":"resto-3","title":"Restaurant name","location":"City, Province","comment":"Your review goes here.","rating":0,"image":""},
    {"id":"resto-4","title":"Restaurant name","location":"City, Province","comment":"Your review goes here.","rating":0,"image":""}
  ],
  "seasonal": [
    {"id":"seasonal-1","title":"Summer Menu","restaurant":"Restaurant 1","comment":"Fresh asparagus, herb-roasted chicken, and a bright lemon tart made with seasonal ingredients.","rating":0,"image":""},
    {"id":"seasonal-2","title":"Fall Menu","restaurant":"Restaurant 2","comment":"Fresh asparagus, herb-roasted chicken, and a bright lemon tart made with seasonal ingredients.","rating":0,"image":""},
    {"id":"seasonal-3","title":"Winter Menu","restaurant":"Restaurant 3","comment":"Fresh asparagus, herb-roasted chicken, and a bright lemon tart made with seasonal ingredients.","rating":0,"image":""},
    {"id":"seasonal-4","title":"Spring Menu","restaurant":"Restaurant 4","comment":"Fresh asparagus, herb-roasted chicken, and a bright lemon tart made with seasonal ingredients.","rating":0,"image":""}
  ]
}`);

let cards = [];
let activeCard = null;
let cardPlaceholder = null;

const cardDialog = document.createElement("dialog");
const dialogCloseButton = document.createElement("button");
const createDialog = document.createElement("dialog");
const createButton = document.createElement("button");
const statusMessage = document.createElement("p");

cardDialog.className = "card-dialog";
cardDialog.setAttribute("aria-label", "Expanded restaurant card");
dialogCloseButton.className = "dialog-close";
dialogCloseButton.type = "button";
dialogCloseButton.setAttribute("aria-label", "Close expanded card");
dialogCloseButton.textContent = "\u00d7";

createDialog.className = "create-dialog";
createDialog.setAttribute("aria-labelledby", "create-card-title");
createButton.className = "create-card-button";
createButton.type = "button";
createButton.textContent = "+ Create new";

statusMessage.className = "storage-status";
statusMessage.setAttribute("role", "status");
statusMessage.setAttribute("aria-live", "polite");

document.body.append(cardDialog, createDialog, createButton, statusMessage);

function createElement(tagName, className, text) {
  const element = document.createElement(tagName);
  if (className) {
    element.className = className;
  }
  if (text !== undefined) {
    element.textContent = text;
  }
  return element;
}

function showStatus(message, isError = false) {
  statusMessage.textContent = message;
  statusMessage.classList.toggle("is-error", isError);
  statusMessage.classList.add("is-visible");
  window.clearTimeout(showStatus.timeoutId);
  showStatus.timeoutId = window.setTimeout(() => {
    statusMessage.classList.remove("is-visible");
  }, 4000);
}

function loadStoredCards() {
  const storedCards = localStorage.getItem(storageKey);
  if (!storedCards) {
    return null;
  }

  try {
    const parsedCards = JSON.parse(storedCards);
    if (!Array.isArray(parsedCards)) {
      throw new Error("Stored card data is not an array.");
    }
    return parsedCards;
  } catch (error) {
    console.error("Could not read saved restaurant cards.", error);
    localStorage.removeItem(storageKey);
    showStatus("Saved card data could not be read. Demo cards were restored.", true);
    return null;
  }
}

function saveCards() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(cards));
    return true;
  } catch (error) {
    console.error("Could not save restaurant cards.", error);
    showStatus("Could not save. Try a smaller image or clear browser storage.", true);
    return false;
  }
}

function readImage(file) {
  return new Promise((resolve, reject) => {
    if (!file) {
      resolve("");
      return;
    }
    if (!file.type.startsWith("image/")) {
      reject(new Error("Please choose an image file."));
      return;
    }
    if (file.size > maxImageBytes) {
      reject(new Error("Please choose an image smaller than 2 MB."));
      return;
    }

    const reader = new FileReader();
    reader.addEventListener("load", () => resolve(String(reader.result)));
    reader.addEventListener("error", () => reject(new Error("The image could not be read.")));
    reader.readAsDataURL(file);
  });
}

function makeLabel(id, text) {
  const label = createElement("label", "", text);
  label.htmlFor = id;
  return label;
}

function makeInput(id, name, type = "text", placeholder = "") {
  const input = createElement("input");
  input.id = id;
  input.name = name;
  input.type = type;
  input.placeholder = placeholder;
  return input;
}

function makeImage(cardData) {
  if (cardData.image) {
    const image = createElement("img", "card-image");
    image.src = cardData.image;
    image.alt = `${cardData.title} photo`;
    return image;
  }
  return createElement("p", "image-placeholder", "[ image placeholder ]");
}

function makeRating(cardData, onChange) {
  const rating = createElement("p", "restaurant-rating");
  rating.append(createElement("strong", "", "Rating:"));

  const stars = createElement("span", "rating-stars");
  stars.setAttribute("role", "group");
  stars.setAttribute("aria-label", cardData.rating ? `Your rating: ${cardData.rating} stars` : "Choose a rating");

  for (let value = 1; value <= 5; value += 1) {
    const selected = value <= cardData.rating;
    const star = createElement("button", `rating-star${selected ? " is-selected" : ""}`, selected ? "\u2605" : "\u2606");
    star.type = "button";
    star.setAttribute("aria-label", `${value} ${value === 1 ? "star" : "stars"}`);
    star.setAttribute("aria-pressed", String(value === cardData.rating));

    star.addEventListener("click", () => {
      cardData.rating = value;
      stars.querySelectorAll(".rating-star").forEach((otherStar, index) => {
        const isSelected = index < value;
        otherStar.textContent = isSelected ? "\u2605" : "\u2606";
        otherStar.classList.toggle("is-selected", isSelected);
        otherStar.setAttribute("aria-pressed", String(index + 1 === value));
      });
      stars.setAttribute("aria-label", `Your rating: ${value} ${value === 1 ? "star" : "stars"}`);
      onChange();
    });
    stars.append(star);
  }

  rating.append(stars);
  return rating;
}

function makeCard(cardData) {
  const article = createElement("article", "restaurant-card");
  article.dataset.cardId = cardData.id;
  article.tabIndex = 0;
  article.setAttribute("aria-haspopup", "dialog");
  article.setAttribute("aria-label", `Expand ${cardData.title}`);

  if (pageType === "seasonal") {
    const fieldset = createElement("fieldset");
    fieldset.append(createElement("legend", "", cardData.restaurant));
    fieldset.append(makeImage(cardData));

    const menu = createElement("section");
    menu.append(createElement("h2", "", cardData.title));
    menu.append(createElement("p", "", cardData.comment));
    fieldset.append(menu);
    fieldset.append(makeRating(cardData, () => {
      if (saveCards()) {
        showStatus("Rating saved.");
      }
    }));
    fieldset.append(makeUpdateForm(cardData));
    article.append(fieldset);
  } else {
    article.append(createElement("h2", "", cardData.title));
    article.append(makeImage(cardData));
    article.append(createElement("p", "", `Location: ${cardData.location}`));
    article.append(createElement("p", "", `Comment: ${cardData.comment}`));
    article.append(makeRating(cardData, () => {
      if (saveCards()) {
        showStatus("Rating saved.");
      }
    }));
    article.append(makeUpdateForm(cardData));
  }

  article.addEventListener("click", (event) => {
    if (event.target.closest("button, input, textarea, select, label, form, a")) {
      return;
    }
    openCard(article);
  });

  article.addEventListener("keydown", (event) => {
    if (event.target !== article || (event.key !== "Enter" && event.key !== " ")) {
      return;
    }
    event.preventDefault();
    openCard(article);
  });

  return article;
}

function makeUpdateForm(cardData) {
  const form = createElement("form");
  const fieldId = cardData.id;
  const imageInput = makeInput(`${fieldId}-picture`, "picture", "file");
  imageInput.accept = "image/*";
  const commentInput = createElement("textarea");
  commentInput.id = `${fieldId}-comment`;
  commentInput.name = "comment";
  commentInput.rows = 3;
  commentInput.placeholder = "Share your thoughts";
  commentInput.value = cardData.comment;

  form.append(
    makeLabel(imageInput.id, "Add or replace a picture:"),
    imageInput,
    makeLabel(commentInput.id, "Add a comment:"),
    commentInput,
    createElement("button", "", "Post")
  );

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const submitButton = form.querySelector("button");
    submitButton.disabled = true;

    try {
      const image = await readImage(imageInput.files[0]);
      cardData.comment = commentInput.value.trim() || cardData.comment;
      if (image) {
        cardData.image = image;
      }
      if (saveCards()) {
        if (activeCard) {
          closeCard();
        }
        if (cardDialog.open) {
          cardDialog.close();
        }
        renderCards();
        showStatus("Text and photo saved.");
      }
    } catch (error) {
      console.error("Could not save card update.", error);
      showStatus(error.message, true);
    } finally {
      submitButton.disabled = false;
    }
  });

  return form;
}

function renderCards() {
  cardList.replaceChildren(...cards.map(makeCard));
  filterCards();
}

function filterCards() {
  const query = searchInput.value.trim().toLocaleLowerCase();
  cardList.querySelectorAll(".restaurant-card").forEach((card) => {
    card.hidden = !card.textContent.toLocaleLowerCase().includes(query);
  });
}

function openCard(card) {
  if (cardDialog.open) {
    return;
  }

  activeCard = card;
  cardPlaceholder = document.createComment("Card position");
  card.before(cardPlaceholder);
  cardDialog.append(dialogCloseButton, card);
  cardDialog.showModal();
  dialogCloseButton.focus();
}

function closeCard() {
  if (!activeCard || !cardPlaceholder) {
    return;
  }

  cardPlaceholder.before(activeCard);
  cardPlaceholder.remove();
  activeCard.focus();
  activeCard = null;
  cardPlaceholder = null;
}

function makeCreateForm() {
  const heading = createElement("h2", "", pageType === "seasonal" ? "Create a seasonal menu card" : "Create a restaurant card");
  heading.id = "create-card-title";
  const form = createElement("form");
  const titleInput = makeInput("new-card-title", "title", "text", pageType === "seasonal" ? "Seasonal menu name" : "Restaurant name");
  const secondaryInput = makeInput(
    "new-card-secondary",
    pageType === "seasonal" ? "restaurant" : "location",
    "text",
    pageType === "seasonal" ? "Restaurant name" : "City, Province"
  );
  const commentInput = createElement("textarea");
  commentInput.id = "new-card-comment";
  commentInput.name = "comment";
  commentInput.rows = 4;
  commentInput.placeholder = pageType === "seasonal" ? "Describe this season's menu" : "Write your review";
  const imageInput = makeInput("new-card-picture", "picture", "file");
  imageInput.accept = "image/*";
  const submitButton = createElement("button", "", "Create card");
  const cancelButton = createElement("button", "secondary-button", "Cancel");
  cancelButton.type = "button";

  titleInput.required = true;
  secondaryInput.required = true;
  commentInput.required = true;

  form.append(
    makeLabel(titleInput.id, pageType === "seasonal" ? "Menu title:" : "Restaurant name:"),
    titleInput,
    makeLabel(secondaryInput.id, pageType === "seasonal" ? "Restaurant:" : "Location:"),
    secondaryInput,
    makeLabel(commentInput.id, pageType === "seasonal" ? "Menu description:" : "Comment:"),
    commentInput,
    makeLabel(imageInput.id, "Add a picture:"),
    imageInput,
    submitButton,
    cancelButton
  );

  cancelButton.addEventListener("click", () => createDialog.close());
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    submitButton.disabled = true;

    try {
      const image = await readImage(imageInput.files[0]);
      const cardData = {
        id: `${pageType}-${Date.now()}`,
        title: titleInput.value.trim(),
        comment: commentInput.value.trim(),
        rating: 0,
        image
      };

      if (pageType === "seasonal") {
        cardData.restaurant = secondaryInput.value.trim();
      } else {
        cardData.location = secondaryInput.value.trim();
      }

      cards.unshift(cardData);
      if (saveCards()) {
        renderCards();
        createDialog.close();
        form.reset();
        showStatus("New card created and saved.");
      } else {
        cards.shift();
      }
    } catch (error) {
      console.error("Could not create restaurant card.", error);
      showStatus(error.message, true);
    } finally {
      submitButton.disabled = false;
    }
  });

  createDialog.append(heading, form);
}

async function initialize() {
  let seedCards = loadStoredCards();

  if (!seedCards) {
    try {
      const response = await fetch("card-data.json");
      if (!response.ok) {
        throw new Error(`Could not load seed data (${response.status}).`);
      }
      const seedData = await response.json();
      seedCards = seedData[pageType];
      if (!Array.isArray(seedCards)) {
        throw new Error("Seed data is missing for this page.");
      }
    } catch (error) {
      console.error("Could not load restaurant card data.", error);
      seedCards = fallbackSeedData[pageType];
      showStatus("Demo data loaded from the built-in JSON fallback.", true);
    }
  }

  cards = seedCards;
  renderCards();
  if (!localStorage.getItem(storageKey) && cards.length) {
    saveCards();
  }
}

searchInput?.addEventListener("input", filterCards);
dialogCloseButton.addEventListener("click", () => cardDialog.close());
cardDialog.addEventListener("click", (event) => {
  if (event.target === cardDialog) {
    cardDialog.close();
  }
});
cardDialog.addEventListener("close", closeCard);
createButton.addEventListener("click", () => createDialog.showModal());
createDialog.addEventListener("click", (event) => {
  if (event.target === createDialog) {
    createDialog.close();
  }
});

makeCreateForm();
initialize();
