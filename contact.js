const contactForm = document.querySelector(".contact-form");
const contactStatus = document.querySelector("#contact-status");
const submitButton = contactForm.querySelector('button[type="submit"]');

contactForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!contactForm.reportValidity()) return;

  submitButton.disabled = true;
  contactStatus.textContent = "Saving your inquiry...";
  contactStatus.classList.remove("contact-note--error", "contact-note--success");

  try {
    const response = await fetch(contactForm.action, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(Object.fromEntries(new FormData(contactForm))),
    });
    const result = await response.json();

    if (!response.ok || !result.ok) throw new Error("Inquiry could not be saved");

    contactForm.reset();
    contactStatus.textContent = "Thank you. Your inquiry has been received.";
    contactStatus.classList.add("contact-note--success");
  } catch {
    contactStatus.textContent = "We could not save your inquiry. Please email rahulkfreelancer@gmail.com directly.";
    contactStatus.classList.add("contact-note--error");
  } finally {
    submitButton.disabled = false;
  }
});