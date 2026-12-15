import { ChevronDown, Search } from "lucide-react";
import { Input } from "../ui/input";
import { AnimatePresence, motion } from "framer-motion";

type StoreFiltersProps = {
  search: string;
  setSearch: (value: string) => void;
  sortBy: string;
  setSortBy: (value: string) => void;
  isSortOpen: boolean;
  setIsSortOpen: (value: boolean) => void;
  sortOptions: {
    value: string;
    label: string;
  }[];
};

export default function StoreFilters({
  search,
  setSearch,
  sortBy,
  setSortBy,
  isSortOpen,
  setIsSortOpen,
  sortOptions,
}: StoreFiltersProps) {
  return (
    <div className="relative z-50 flex flex-col sm:flex-row gap-3 mb-4 items-end">
      <div className="relative w-full">
        <p className="text-xs text-muted-foreground mb-1">
          Szukaj produktów
        </p>

        <Search className="absolute left-3 top-1/2 w-4 h-4 text-muted-foreground" />

        <Input
          placeholder="Znajdź coś dla siebie..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className="pl-10 bg-card border-border focus:border-primary/50 h-11 rounded-xl"
        />
      </div>

      <div className="relative md:w-[220px] w-full">
        <p className="text-xs text-muted-foreground mb-1">
          Sortowanie
        </p>

        <button
          onClick={() => setIsSortOpen(!isSortOpen)}
          className="w-full h-11 px-4 rounded-xl border border-border bg-card flex items-center justify-between"
        >
          <span>
            {sortOptions.find(
              (option) => option.value === sortBy
            )?.label}
          </span>

          <ChevronDown
            size={18}
            className={`transition-transform ${
              isSortOpen ? "rotate-180" : ""
            }`}
          />
        </button>

        <AnimatePresence>
          {isSortOpen && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="absolute top-full mt-1 z-[999] w-full rounded-xl border border-border bg-card p-1"
            >
              {sortOptions.map((option) => (
                <button
                  key={option.value}
                  onClick={() => {
                    setSortBy(option.value);
                    setIsSortOpen(false);
                  }}
                  className="w-full text-left p-2 rounded-md hover:bg-primary hover:text-black"
                >
                  {option.label}
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
