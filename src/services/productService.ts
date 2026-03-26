import { query, where, getDocs, collection } from "firebase/firestore";
import { db } from "../firebase";
import type { Product } from "../types";

export const getProductsByCategory = async (catName: string): Promise<Product[]> => {
  const q = query(
    collection(db, "products"),
    where("category", "==", catName)
  );

  const snapshot = await getDocs(q);

  return snapshot.docs.map(doc => ({
    id: doc.id,
    ...doc.data()
  })) as Product[];
};
