package prepbench.week3;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.net.URI;
import java.util.Set;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;
import prepbench.week3.BookmarkService.Bookmark;
import prepbench.week3.BookmarkService.BookmarkNotFoundException;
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
@RestController
@RequestMapping("/api/bookmarks")
public class BookmarksController {

  /** Request body for POST and PUT. */
  public record BookmarkRequest(
      @NotBlank @Pattern(regexp = "https?://.+", message = "must be an http(s) URL") String url,
      @NotBlank @Size(max = 200) String title,
      Set<@NotBlank String> tags) {
    public Set<String> tagsOrEmpty() {
      return tags == null ? Set.of() : tags;
    }
  }

  private final BookmarkService service;

  public BookmarksController(BookmarkService service) {
    this.service = service;
  }

  @GetMapping
  public PageResult<Bookmark> list(
      @RequestParam(defaultValue = "0") @Min(0) int page,
      @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
    return service.list(page, size);
  }

  @GetMapping("/{id}")
  public Bookmark get(@PathVariable long id) {
    return service.find(id).orElseThrow(() -> new BookmarkNotFoundException(id));
  }

  @PostMapping
  public ResponseEntity<Bookmark> create(@Valid @RequestBody BookmarkRequest request) {
    Bookmark created = service.create(request.url(), request.title(), request.tagsOrEmpty());
    URI location =
        ServletUriComponentsBuilder.fromCurrentRequest().path("/{id}").buildAndExpand(created.id()).toUri();
    return ResponseEntity.created(location).body(created);
  }

  @PutMapping("/{id}")
  public Bookmark update(@PathVariable long id, @Valid @RequestBody BookmarkRequest request) {
    return service
        .update(id, request.url(), request.title(), request.tagsOrEmpty())
        .orElseThrow(() -> new BookmarkNotFoundException(id));
  }

  @DeleteMapping("/{id}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void delete(@PathVariable long id) {
    if (!service.delete(id)) {
      throw new BookmarkNotFoundException(id);
    }
  }

  @RestControllerAdvice(assignableTypes = BookmarksController.class)
  public static class ProblemAdvice {
    @ExceptionHandler(BookmarkNotFoundException.class)
    ProblemDetail notFound(BookmarkNotFoundException e) {
      ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, e.getMessage());
      problem.setTitle("Not Found");
      problem.setProperty("bookmarkId", e.id());
      return problem;
    }
  }
}
