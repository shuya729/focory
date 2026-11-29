import { type DbClient, takeFirstRow } from "../../lib/db/client";
import { contacts } from "../../lib/db/schema";

type NewContact = Pick<
  typeof contacts.$inferInsert,
  "name" | "email" | "content"
>;

export async function insertContact(db: DbClient, contact: NewContact) {
  const rows = await db.insert(contacts).values(contact).returning({
    id: contacts.id,
    name: contacts.name,
    email: contacts.email,
    content: contacts.content,
    createdAt: contacts.createdAt,
    updatedAt: contacts.updatedAt,
  });
  return takeFirstRow(rows);
}
