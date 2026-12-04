import type { MessagesShape } from "@/lib/i18n/define-messages";
import type { organizationsMessages as ptBR } from "./i18n.pt-BR";

export const organizationsMessages: MessagesShape<typeof ptBR> = {
  switcher: {
    heading: "Organizations",
    create: "New organization",
    switched: "Now in {name}.",
  },
  create: {
    title: "New organization",
    description: "Connectors, skills and memory are kept separate per organization.",
    name: "Name",
    slug: "Identifier",
    slugHint: "Shows up in the URL and the CLI.",
    submit: "Create organization",
    submitting: "Creating",
    created: "{name} created.",
  },
  settings: {
    title: "Organization",
    name: "Name",
    nameSaved: "Name saved.",
    editName: "Change name",
    saveName: "Save name",
    cancel: "Cancel",
    slug: "Identifier",
    uploadLogo: "Upload image",
    changeLogo: "Change image",
    logoUpdated: "Image updated.",
    logoRemoved: "Image removed.",
    removeLogoTitle: "Remove image?",
    removeLogoDescription: "The organization goes back to showing its initial.",
    remove: "Remove",
    dangerTitle: "Danger zone",
    deleteLabel: "Delete organization",
    deleteDescription: "Removes its connections, API keys, memories and skills.",
    deleteOnlyOne: "This is your only organization. Create another one before deleting it.",
    deleteTitle: "Delete {name}?",
    deleteWarning:
      "This organization's connections, API keys, memories, skills and history are removed. This can't be undone.",
    deleteConfirmLabel: "Type {name} to confirm",
    deleteSubmit: "Delete",
    deleting: "Deleting",
    deleted: "{name} deleted.",
  },
};
