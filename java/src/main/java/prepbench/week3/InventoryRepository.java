package prepbench.week3;

/** Given: the second collaborator of {@link OrderService}. Mocked in {@link MockitoKata}. */
public interface InventoryRepository {

  /** Units currently on hand for the SKU; 0 for unknown SKUs. */
  int stockOf(String sku);

  /** Takes {@code quantity} units out of stock. Only called after payment succeeded. */
  void reserve(String sku, int quantity);
}
