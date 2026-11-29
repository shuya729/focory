import { SaveFailedError } from "../../errors";
import type {
  ContactsRepository,
  CreateContactInput,
  StoredContact,
} from "./types";

export class ContactsService {
  private readonly repository: ContactsRepository;

  constructor(repository: ContactsRepository) {
    this.repository = repository;
  }

  async createContact(input: CreateContactInput): Promise<StoredContact> {
    const contact = await this.repository.create(input);
    if (!contact) {
      throw new SaveFailedError("Failed to save contact");
    }
    return contact;
  }
}
