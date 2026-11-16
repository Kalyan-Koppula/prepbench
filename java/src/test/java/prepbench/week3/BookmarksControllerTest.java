package prepbench.week3;

import static org.hamcrest.Matchers.endsWith;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import java.util.Optional;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.security.servlet.SecurityAutoConfiguration;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import prepbench.week3.BookmarkService.Bookmark;
import prepbench.week3.BookmarkService.PageResult;

@WebMvcTest(excludeAutoConfiguration = SecurityAutoConfiguration.class)
class BookmarksControllerTest {

  @Configuration
  @Import({BookmarksController.class, BookmarksController.ProblemAdvice.class})
  static class Ctx {}

  @Autowired MockMvc mvc;
  @MockitoBean BookmarkService service;

  private static final Bookmark SPRING = new Bookmark(7, "https://spring.io", "Spring", Set.of("java"));

  @Test
  void list_usesDefaultsAndReturnsThePage() throws Exception {
    when(service.list(0, 20)).thenReturn(new PageResult<>(List.of(SPRING), 0, 20, 1));

    mvc.perform(get("/api/bookmarks"))
        .andExpect(status().isOk())
        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
        .andExpect(jsonPath("$.items[0].id").value(7))
        .andExpect(jsonPath("$.items[0].url").value("https://spring.io"))
        .andExpect(jsonPath("$.total").value(1));
  }

  @Test
  void list_passesPagingParams_andRejectsOversizedPages() throws Exception {
    when(service.list(2, 50)).thenReturn(new PageResult<>(List.of(), 2, 50, 0));

    mvc.perform(get("/api/bookmarks").param("page", "2").param("size", "50")).andExpect(status().isOk());
    verify(service).list(2, 50);

    mvc.perform(get("/api/bookmarks").param("size", "101")).andExpect(status().isBadRequest());
    mvc.perform(get("/api/bookmarks").param("page", "-1")).andExpect(status().isBadRequest());
  }

  @Test
  void get_returnsBookmark() throws Exception {
    when(service.find(7L)).thenReturn(Optional.of(SPRING));

    mvc.perform(get("/api/bookmarks/7"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.title").value("Spring"))
        .andExpect(jsonPath("$.tags[0]").value("java"));
  }

  @Test
  void get_missing_isAProblemDetail404() throws Exception {
    when(service.find(42L)).thenReturn(Optional.empty());

    mvc.perform(get("/api/bookmarks/42"))
        .andExpect(status().isNotFound())
        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
        .andExpect(jsonPath("$.status").value(404))
        .andExpect(jsonPath("$.title").value("Not Found"))
        .andExpect(jsonPath("$.detail").value("Bookmark 42 not found"))
        .andExpect(jsonPath("$.instance").value("/api/bookmarks/42"));
  }

  @Test
  void create_returns201WithLocation() throws Exception {
    when(service.create("https://spring.io", "Spring", Set.of("java"))).thenReturn(SPRING);

    mvc.perform(
            post("/api/bookmarks")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"url\":\"https://spring.io\",\"title\":\"Spring\",\"tags\":[\"java\"]}"))
        .andExpect(status().isCreated())
        .andExpect(header().string("Location", endsWith("/api/bookmarks/7")))
        .andExpect(jsonPath("$.id").value(7));
  }

  @Test
  void create_withoutTags_passesEmptySet() throws Exception {
    when(service.create("https://spring.io", "Spring", Set.of()))
        .thenReturn(new Bookmark(8, "https://spring.io", "Spring", Set.of()));

    mvc.perform(
            post("/api/bookmarks")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"url\":\"https://spring.io\",\"title\":\"Spring\"}"))
        .andExpect(status().isCreated());
    verify(service).create("https://spring.io", "Spring", Set.of());
  }

  @Test
  void create_invalidBody_is400() throws Exception {
    mvc.perform(
            post("/api/bookmarks")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"url\":\"ftp://nope\",\"title\":\"\"}"))
        .andExpect(status().isBadRequest());
    verify(service, never()).create(any(), any(), any());
  }

  @Test
  void update_returns200_or404() throws Exception {
    when(service.update(7L, "https://spring.io/new", "New", Set.of()))
        .thenReturn(Optional.of(new Bookmark(7, "https://spring.io/new", "New", Set.of())));
    when(service.update(99L, "https://spring.io/new", "New", Set.of())).thenReturn(Optional.empty());

    mvc.perform(
            put("/api/bookmarks/7")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"url\":\"https://spring.io/new\",\"title\":\"New\"}"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.title").value("New"));

    mvc.perform(
            put("/api/bookmarks/99")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"url\":\"https://spring.io/new\",\"title\":\"New\"}"))
        .andExpect(status().isNotFound())
        .andExpect(jsonPath("$.detail").value("Bookmark 99 not found"));
  }

  @Test
  void delete_returns204_or404() throws Exception {
    when(service.delete(7L)).thenReturn(true);
    when(service.delete(99L)).thenReturn(false);

    mvc.perform(delete("/api/bookmarks/7")).andExpect(status().isNoContent());
    mvc.perform(delete("/api/bookmarks/99"))
        .andExpect(status().isNotFound())
        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON));
  }
}
