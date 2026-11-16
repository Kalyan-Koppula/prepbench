package dev.prepbench.bookmarks.api;

import dev.prepbench.bookmarks.domain.Bookmark;
import dev.prepbench.bookmarks.domain.BookmarkService;
import dev.prepbench.bookmarks.domain.Tag;
import dev.prepbench.bookmarks.security.CurrentUser;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.net.URI;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.TreeSet;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

@RestController
@RequestMapping("/api/bookmarks")
public class BookmarkController {

  public record BookmarkRequest(
      @NotBlank @Pattern(regexp = "https?://.+", message = "must be an http(s) URL") @Size(max = 2048) String url,
      @NotBlank @Size(max = 200) String title,
      Set<@NotBlank @Size(max = 40) String> tags) {}

  public record BookmarkResponse(long id, String url, String title, Set<String> tags, Instant createdAt) {
    static BookmarkResponse from(Bookmark b) {
      Set<String> tags = new TreeSet<>(b.getTags().stream().map(Tag::getName).toList());
      return new BookmarkResponse(b.getId(), b.getUrl(), b.getTitle(), tags, b.getCreatedAt());
    }
  }

  public record PageResponse<T>(List<T> items, int page, int size, long totalElements, int totalPages) {
    static <T> PageResponse<T> of(Page<T> page) {
      return new PageResponse<>(page.getContent(), page.getNumber(), page.getSize(), page.getTotalElements(), page.getTotalPages());
    }
  }

  private final BookmarkService service;

  public BookmarkController(BookmarkService service) {
    this.service = service;
  }

  @GetMapping
  public PageResponse<BookmarkResponse> list(
      @AuthenticationPrincipal Jwt jwt,
      @RequestParam(required = false) String tag,
      @RequestParam(defaultValue = "0") @Min(0) int page,
      @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
    var pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt", "id"));
    return PageResponse.of(service.list(CurrentUser.id(jwt), tag, pageable).map(BookmarkResponse::from));
  }

  @GetMapping("/{id}")
  public BookmarkResponse get(@AuthenticationPrincipal Jwt jwt, @PathVariable long id) {
    return BookmarkResponse.from(service.get(CurrentUser.id(jwt), id));
  }

  @PostMapping
  public ResponseEntity<BookmarkResponse> create(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody BookmarkRequest body) {
    Bookmark created = service.create(CurrentUser.id(jwt), body.url(), body.title(), body.tags());
    URI location = ServletUriComponentsBuilder.fromCurrentRequest().path("/{id}").buildAndExpand(created.getId()).toUri();
    return ResponseEntity.created(location).body(BookmarkResponse.from(created));
  }

  @PutMapping("/{id}")
  public BookmarkResponse update(
      @AuthenticationPrincipal Jwt jwt, @PathVariable long id, @Valid @RequestBody BookmarkRequest body) {
    return BookmarkResponse.from(service.update(CurrentUser.id(jwt), id, body.url(), body.title(), body.tags()));
  }

  @DeleteMapping("/{id}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void delete(@AuthenticationPrincipal Jwt jwt, @PathVariable long id) {
    service.delete(CurrentUser.id(jwt), id);
  }
}
