import { useState, useEffect } from "react";
import { Check, ChevronLeft, ChevronRight, Clock3, Minus, Package, Plus, ShieldCheck, ShoppingCart, Tag, Truck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogClose, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useCart } from "@/context/CartContext";
import type { ProductQuickViewProps, StoreProductVariation } from "@/types/store";

export function ProductQuickView({ product, open, onClose }: ProductQuickViewProps) {
  const { addItem } = useCart();
  const [qty, setQty] = useState(1);
  const [variations, setVariations] = useState<StoreProductVariation[]>([]);
  const [selectedVariation, setSelectedVariation] = useState<StoreProductVariation | null>(null);
  const [activeImageIndex, setActiveImageIndex] = useState(0);

  useEffect(() => {
    setSelectedVariation(null);
    setQty(1);
    setActiveImageIndex(0);
    if (!open || !product?.hasVariations) {
      setVariations([]);
      return;
    }
    const productId = product.id;
    async function fetchVariations() {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/products/${productId}/variations`);
      const data: StoreProductVariation[] = await response.json();
      setVariations(data);
    }
    fetchVariations();
  }, [open, product]);

  if (!product) return null;
  
  const hasAvailableVariation = variations.some((variation) => variation.stock > 0);
  const maxQty = product.hasVariations ? selectedVariation?.stock ?? 1 : product.stock;
  
  const displayImages = selectedVariation?.image
    ? [selectedVariation.image] : product.images?.length
      ? product.images : product.image
        ? [product.image] : [];

  const currentImageIndex = Math.min(activeImageIndex, displayImages.length - 1);
  const displayImage = displayImages[currentImageIndex] || "";

  const handleAddToCart = () => {
    if (product.hasVariations) {
      if (!selectedVariation) return;

      for (let index = 0; index < qty; index += 1) {
        addItem({
          id: selectedVariation.id,
          productId: product.id,
          variationId: selectedVariation.id,
          name: selectedVariation.name,
          price: selectedVariation.price,
          image: selectedVariation.image || product.image,
        });
      }
    } else {
      for (let index = 0; index < qty; index += 1) {
        addItem({
          ...product,
          productId: product.id,
        });
      }
    }

    setQty(1);
    onClose(false);
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="z-[201] max-w-7xl h-[95vh] p-0 gap-0 bg-card border-border rounded-2xl overflow-y-auto">
        <DialogClose className="
        absolute
        top-4
        right-2
        z-10
        p-2
        rounded-full
        bg-background/80
        backdrop-blur
        border
        border-border
        hover:bg-background
        transition-colors
        ">
          <X className="w-4 h-4" />
        </DialogClose>
        <div className="grid grid-cols-1 md:grid-cols-[450px_1fr] h-full">
          <div className="bg-muted/30 relative flex flex-col items-center justify-center h-full overflow-hidden">
            {displayImage && (
              <img
                src={displayImage}
                alt={selectedVariation?.name || product.name}
                className="max-w-full max-h-[80vh] object-contain"
              />
            )}

            {displayImages.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setActiveImageIndex((current) =>
                      (current - 1 + displayImages.length) % displayImages.length
                    )
                  }
                  className="absolute left-3 top-1/2 -translate-y-1/2 z-10 rounded-full bg-background/80 p-2 hover:bg-background transition-colors"
                  aria-label="Poprzednie zdjęcie"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setActiveImageIndex((current) =>
                      (current + 1) % displayImages.length
                    )
                  }
                  className="absolute right-3 top-1/2 -translate-y-1/2 z-10 rounded-full bg-background/80 p-2 hover:bg-background transition-colors"
                  aria-label="Następne zdjęcie"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>

                <div className="absolute bottom-3 left-0 right-0 flex justify-center gap-2 px-4">
                  {displayImages.map((image, index) => (
                    <button
                      key={`${image}-${index}`}
                      type="button"
                      onClick={() => setActiveImageIndex(index)}
                      className={`w-14 h-14 rounded-lg overflow-hidden border-2 transition-colors ${
                        currentImageIndex === index
                          ? "border-primary"
                          : "border-border opacity-60 hover:opacity-100"
                      }`}
                      aria-label={`Pokaż zdjęcie ${index + 1}`}
                    >
                      <img
                        src={image}
                        alt=""
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              </>
            )}

            {product.onSale && (
              <div className={`absolute top-3 left-3 px-2 py-0.5 rounded-full flex items-center border text-xs font-medium bg-red-600 text-white border-black`}>
                {product.onSale && <Tag className="w-3 h-3 mr-1" />}
                Promocja
              </div>
            )}
            {product.preorder && (
              <div className={`absolute top-12 left-3 px-2 py-0.5 rounded-full flex items-center border text-xs font-medium bg-primary text-black border-black`}>
                {product.preorder && <Clock3 className="w-3 h-3 mr-1" />}
                Przedsprzedaż
              </div>
            )}
          </div>
          <div className="p-6 flex flex-col h-full min-h-0">
            <div className="flex-1 overflow-y-auto min-h-0">
              <div className="flex flex-wrap gap-2 mb-3">
                {product.categories.map((category) => (
                  <span
                    key={category.id}
                    className="px-2 py-1 rounded-full text-xs border border-primary/20 bg-primary/10 text-primary"
                  >
                    {category.name}
                  </span>
                ))}
              </div>
              <DialogTitle className="font-heading text-xl font-bold tracking-wide mb-3">
                {product.name}
              </DialogTitle>
              {product.rating && (
                <div className="flex items-center gap-2 mb-4">
                  <div className="flex items-center gap-0.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <span
                        key={star}
                        className={`text-sm ${
                          star <= Math.round(product.rating ?? 0)
                            ? "text-primary"
                            : "text-muted"
                        }`}
                      >
                        ★
                      </span>
                    ))}
                  </div>
                  <span className="text-sm text-muted-foreground">
                    ({product.rating})
                  </span>
                </div>
              )}
              <DialogDescription
                className="
                  max-h-[45vh]
                  overflow-y-auto
                  pr-2
                  text-muted-foreground
                  text-sm
                  leading-relaxed
                "
                dangerouslySetInnerHTML={{ __html: product.description }}
              />
              {product.hasVariations && variations.length > 0 && (
                <div className="mt-6">
                  <p className="text-sm font-medium mb-3">
                    Wybierz wariant:
                  </p>

                  <div className="flex flex-wrap gap-2">
                    {variations.map((variation) => (
                      <button
                        key={variation.id}
                        type="button"
                        onClick={() => {
                          setSelectedVariation(variation);
                          setQty(1);
                        }}
                        disabled={variation.stock === 0}
                        className={`
                          px-3 py-2 rounded-lg border text-sm transition-colors
                          ${
                            selectedVariation?.id === variation.id
                              ? "border-primary bg-primary/10 text-primary"
                              : variation.stock !== 0 
                                ? "border-border hover:border-primary/50"
                                : "opacity-50 cursor-not-allowed"
                          }
                        `}
                      >

                        {variation.name}<br />
                        {variation.stock > 0 ? (
                          <div className="flex items-center gap-1">
                            <Check className="w-3.5 h-3.5 text-green-400" />
                            <span className="text-xs text-green-400">Dostępny ({variation.stock})</span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1">
                            <Package className="w-3.5 h-3.5" />
                            <span className="text-xs">Niedostępny</span>
                          </div>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <div className="shrink-0 pt-4 border-t border-border mt-4">
              <div className="flex items-baseline gap-2 mb-4">
                <span className="font-heading text-2xl font-bold text-gold-gradient">
                  {product.hasVariations 
                    ? (selectedVariation ? (`${selectedVariation.price * qty} zł`) : product.inStock ? ("Wybierz wariant") : "") 
                    : (`${product.onSale ? (product.salePrice !== null ? product.salePrice * qty : "") : product.price * qty} zł`)
                  }
                </span>
                {product.onSale &&
                  (product.hasVariations
                    ? selectedVariation?.regularPrice != null &&
                      selectedVariation.regularPrice > selectedVariation.price
                    : product.regularPrice != null &&
                      product.regularPrice > product.price) && (
                    <span className="text-muted-foreground line-through">
                      {(
                        (product.hasVariations
                          ? selectedVariation!.regularPrice!
                          : product.regularPrice!) * qty
                      ).toFixed(2)} zł
                    </span>
                  )}
              </div>
              {(product.hasVariations ? hasAvailableVariation : product.inStock && product.stock !== 0)
              ? (
                <>
                  <div className="flex items-center gap-1 mb-2">
                    <Check className="w-3.5 h-3.5 text-green-400" />
                    <span className="text-xs text-green-400">
                      Dostępny{" "}
                      {!product.hasVariations && `(${product.stock})`}
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="flex items-center border border-border rounded-lg">
                      <button
                        onClick={() => setQty((current) => Math.max(1, current - 1))}
                        className="p-2.5 hover:bg-muted/30 transition-colors"
                      >
                        <Minus className="w-4 h-4" />
                      </button>

                      <span className="w-10 text-center text-sm font-medium">
                        {qty}
                      </span>

                      <button
                        onClick={() => setQty((current) => Math.min(maxQty, current + 1))}
                        className="p-2.5 hover:bg-muted/30 transition-colors"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>

                    <Button
                      className={`
                        flex-1 font-heading tracking-wider text-xs font-semibold ${
                          !product.hasVariations || selectedVariation
                            ? "bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer"
                            : "bg-muted text-muted-foreground hover:bg-muted/90 cursor-not-allowed"
                        }
                      `}
                      onClick={handleAddToCart}
                      disabled={product.hasVariations && !selectedVariation}
                    >
                      {product.hasVariations && !selectedVariation ? (
                        <>
                          <ShoppingCart className="w-4 h-4 mr-2" />
                          <span>Wybierz wariant</span>
                        </>
                      ) : (
                        <>
                          <ShoppingCart className="w-4 h-4 mr-2" />
                          <span>Dodaj do koszyka</span>
                        </>
                      )}
                    </Button>
                  </div>
                </>
              ) : product.hasVariations ? (
                <div className="flex items-center gap-2 text-muted-foreground text-sm py-3">
                  <Package className="w-4 h-4" />
                  <span>Produkt niedostępny</span>
                </div>
              ) : product.inStock && product.stock === 0 ? (
                <div className="flex items-center gap-2 text-muted-foreground text-sm py-3">
                  <Package className="w-4 h-4" />
                  <span>Produkt niedostępny</span>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-muted-foreground text-sm py-3">
                  <Package className="w-4 h-4" />
                  <span>Produkt niedostępny - Premiera wkrótce</span>
                </div>
              )}
              <div className="flex items-center gap-4 pt-4 text-muted-foreground text-xs">
                {product.inStock && (
                  <>
                    <div className="flex items-center gap-1.5">
                      <Truck className="w-3.5 h-3.5" />
                      Darmowa dostawa od 299zł
                    </div>
                    <div className="flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Gwarancja jakości
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}