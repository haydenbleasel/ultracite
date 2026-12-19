import { NEW_TAB_HINT_ID } from "blume/core/new-tab.ts";

// Blume renders the assistant into document.body after hydration and again
// when Astro replaces the body. Observe only the portal mount, never edits
// to a conversation or the contents of the input.
const showNotice = (): boolean => {
  const form = document.querySelector("[data-blume-assistant-panel] form");
  const input = form?.querySelector("textarea");

  if (!(form && input)) {
    return false;
  }

  if (document.querySelector("#assistant-privacy")) {
    return true;
  }

  const notice = document.createElement("p");
  notice.id = "assistant-privacy";

  // On phones the assistant covers the page, even across navigations.
  const link = document.createElement("a");
  link.href = "/docs/privacy";
  link.textContent = "Privacy";
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.setAttribute("aria-describedby", NEW_TAB_HINT_ID);

  notice.append(
    "OpenAI receives your question, attached code and recent chat. Leave out secrets and private code. ",
    link
  );
  const description = input.getAttribute("aria-describedby");
  input.setAttribute(
    "aria-describedby",
    description ? `${description} ${notice.id}` : notice.id
  );
  form.before(notice);

  return true;
};

const observer = new MutationObserver(() => {
  if (showNotice()) {
    observer.disconnect();
  }
});

const watchPanel = (): void => {
  observer.disconnect();

  if (!showNotice()) {
    observer.observe(document.body, { childList: true });
  }
};

watchPanel();

document.addEventListener("astro:after-swap", watchPanel);
