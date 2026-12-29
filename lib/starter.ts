import { Book, Journal, newBook } from "./journal";
function sample(
  id: string,
  title: string,
  author: string,
  year: number,
  progress: number,
): Book {
  const status = progress === 100 ? "finished" : progress ? "reading" : "want";
  return {
    ...newBook(
      { id, title, author, year, cover: "/covers/" + id + ".jpg" },
      status,
    ),
    progress,
    sample: true,
  };
}
export const starter: Journal = {
  name: "Reader",
  language: "unknown",
  books: [
    sample("wood", "Norwegian Wood", "Haruki Murakami", 1987, 64),
    sample("atomic", "Atomic Habits", "James Clear", 2018, 38),
    sample("midnight", "The Midnight Library", "Matt Haig", 2020, 82),
    sample("small", "The God of Small Things", "Arundhati Roy", 1997, 100),
    sample("alchemist", "The Alchemist", "Paulo Coelho", 1988, 0),
    sample("educated", "Educated", "Tara Westover", 2018, 100),
    sample("gatsby", "The Great Gatsby", "F. Scott Fitzgerald", 1925, 0),
    sample("sapiens", "Sapiens", "Yuval Noah Harari", 2011, 100),
    sample("orwell", "1984", "George Orwell", 1949, 0),
    sample("psalm", "A Psalm for the Wild-Built", "Becky Chambers", 2021, 100),
  ],
};
