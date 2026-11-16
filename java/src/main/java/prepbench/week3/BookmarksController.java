package prepbench.week3;

import java.util.Set;
import prepbench.week3.BookmarkService.Bookmark;
import prepbench.week3.BookmarkService.PageResult;

/**
 * REST controller for bookmarks on top of the given {@link BookmarkService}. Endpoints under
 * {@code /api/bookmarks}: {@code GET ?page=&size=} (defaults 0/20, {@code size} 1..100 else 400) returns the
 * {@link PageResult}; {@code GET /{id}} 200 or 404; {@code POST} with a validated {@link BookmarkRequest}
 * returns 201 with a {@code Location} header and the created bookmark, 400 when invalid;
 * {@code PUT /{id}} 200 or 404; {@code DELETE /{id}} 204 or 404.
 *
 * <p>404s are raised as {@link BookmarkService.BookmarkNotFoundException} and translated by the nested
 * {@link ProblemAdvice} into an RFC 9457 {@code application/problem+json} body ({@code ProblemDetail}) with
 * {@code status}, {@code title}, {@code detail} = exception message and {@code instance} = request path.
 *
 * <p>Interview angle: how Spring MVC maps methods, where validation runs, why {@code @ControllerAdvice} and
 * Problem Details beat ad-hoc error maps, and what 201 + Location means to an API client.
 */
// TODO: @RestController, @RequestMapping("/api/bookmarks"). Note: do NOT add class-level @Validated; Spring MVC 6.1+
// validates @Min/@Max on parameters itself and maps failures to 400 (HandlerMethodValidationException).
public class BookmarksController {

  /** Request body for POST and PUT. */
  public record BookmarkRequest(
      // TODO: @NotBlank and must start with http:// or https:// (@Pattern)
      String url,
      // TODO: @NotBlank, @Size(max = 200)
      String title,
      // TODO: optional; elements @NotBlank
      Set<String> tags) {
    public Set<String> tagsOrEmpty() {
      return tags == null ? Set.of() : tags;
    }
  }

  private final BookmarkService service;

  public BookmarksController(BookmarkService service) {
    this.service = service;
  }

  // TODO: GET list(page, size) with @Min(0) page, @Min(1) @Max(100) size
  public PageResult<Bookmark> list(int page, int size) {
    throw new UnsupportedOperationException("TODO");
  }

  // TODO: GET /{id}
  public Bookmark get(long id) {
    throw new UnsupportedOperationException("TODO");
  }

  // TODO: POST -> 201 + Location
  public Object create(BookmarkRequest request) {
    throw new UnsupportedOperationException("TODO");
  }

  // TODO: PUT /{id}
  public Bookmark update(long id, BookmarkRequest request) {
    throw new UnsupportedOperationException("TODO");
  }

  // TODO: DELETE /{id} -> 204
  public void delete(long id) {
    throw new UnsupportedOperationException("TODO");
  }

  // TODO: @RestControllerAdvice with an @ExceptionHandler mapping BookmarkNotFoundException to a 404 ProblemDetail
  public static class ProblemAdvice {}
}
