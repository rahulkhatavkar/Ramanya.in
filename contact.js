const contactForm = document.querySelector(".contact-form");

contactForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const formData = new FormData(contactForm);
  const subject = formData.get("subject").trim() || "New inquiry from Ramanya.in";
  const body = [
    `Name: ${formData.get("name")}`,
    `Reply email: ${formData.get("email")}`,
    "",
    formData.get("message"),
  ].join("\n");

  window.location.href = `mailto:rahulkfreelancer@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
});