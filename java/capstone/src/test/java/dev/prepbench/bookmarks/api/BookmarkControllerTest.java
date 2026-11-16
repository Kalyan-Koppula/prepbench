package dev.prepbench.bookmarks.api;

import static org.hamcrest.Matchers.endsWith;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import dev.prepbench.bookmarks.domain.Bookmark;
import dev.prepbench.bookmarks.domain.BookmarkService;
import dev.prepbench.bookmarks.domain.NotFoundException;
import dev.prepbench.bookmarks.domain.Tag;
import dev.prepbench.bookmarks.domain.User;
import dev.prepbench.bookmarks.security.SecurityConfig;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.http.MediaType;
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.JwtRequestPostProcessor;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;

/** Web slice: routing, validation, JSON shape and security rules, with the service mocked. */
@WebMvcTest(BookmarkController.class)
@Import(SecurityConfig.class)
@ActiveProfiles("test")
class BookmarkControllerTest {

  @Autowired MockMvc mvc;
  @MockitoBean BookmarkService service;

  private static JwtRequestPostProcessor asUser(long id) {
    return jwt().jwt(j -> j.subject(String.valueOf(id)));
  }

  private static Bookmark bookmark(long id, String title, String... tags) {
    User owner = new User("ada@example.com", "hash");
    Bookmark b = new Bookmark(owner, "https://example.com/" + id, title);
    ReflectionTestUtils.setField(b, "id", id);
    for (String t : tags) {
      b.getTags().add(new Tag(t));
    }
    return b;
  }

  @Test
  void withoutToken_is401() throws Exception {
    mvc.perform(get("/api/bookmarks")).andExpect(status().isUnauthorized());
  }

  @Test
  void list_isScopedToTheTokenSubject_andSupportsTagFilter() throws Exception {
    when(service.list(eq(7L), eq("java"), any(Pageable.class)))
        .thenReturn(new PageImpl<>(List.of(bookmark(1, "Spring", "java", "spring")), Pageable.ofSize(20), 1));

    mvc.perform(get("/api/bookmarks").param("tag", "java").with(asUser(7)))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.items[0].title").value("Spring"))
        .andExpect(jsonPath("$.items[0].tags[0]").value("java"))
        .andExpect(jsonPath("$.totalElements").value(1))
        .andExpect(header().doesNotExist("Set-Cookie"));
    verify(service, never()).list(eq(7L), isNull(), any(Pageable.class));
  }

  @Test
  void create_returns201WithLocation() throws Exception {
    when(service.create(7L, "https://spring.io", "Spring", Set.of("java"))).thenReturn(bookmark(42, "Spring", "java"));

    mvc.perform(
            post("/api/bookmarks")
                .with(asUser(7))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"url\":\"https://spring.io\",\"title\":\"Spring\",\"tags\":[\"java\"]}"))
        .andExpect(status().isCreated())
        .andExpect(header().string("Location", endsWith("/api/bookmarks/42")))
        .andExpect(jsonPath("$.id").value(42));
  }

  @Test
  void create_invalidBody_isValidationProblem() throws Exception {
    mvc.perform(
            post("/api/bookmarks")
                .with(asUser(7))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"url\":\"ftp://nope\",\"title\":\"\"}"))
        .andExpect(status().isBadRequest())
        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
        .andExpect(jsonPath("$.title").value("Validation failed"))
        .andExpect(jsonPath("$.errors[0].field").value("title"))
        .andExpect(jsonPath("$.errors[1].field").value("url"));
    verify(service, never()).create(any(Long.class), any(), any(), any());
  }

  @Test
  void get_missingOrForeign_is404Problem() throws Exception {
    when(service.get(7L, 99L)).thenThrow(new NotFoundException("Bookmark", 99));

    mvc.perform(get("/api/bookmarks/99").with(asUser(7)))
        .andExpect(status().isNotFound())
        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
        .andExpect(jsonPath("$.detail").value("Bookmark 99 not found"))
        .andExpect(jsonPath("$.instance").value("/api/bookmarks/99"));
  }
}
