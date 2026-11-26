package com.collegeai.backend.voice;

import com.collegeai.backend.dto.RetrievedChunk;
import com.collegeai.backend.dto.VoiceChatResponse;
import com.collegeai.backend.exception.VectorStoreException;
import com.collegeai.backend.service.ChatService;
import com.collegeai.backend.service.DocumentRetrievalService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Answers;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class VoiceConversationServiceTest {

    @Mock
    private ChatService chatService;

    @Mock
    private DocumentRetrievalService documentRetrievalService;

    @Mock(answer = Answers.RETURNS_DEEP_STUBS)
    private ChatClient chatClient;

    private VoiceConversationService voiceConversationService;

    @BeforeEach
    void setUp() {
        voiceConversationService = new VoiceConversationService(chatService);
    }

    @Test
    @DisplayName("processQuestion returns error for null or blank questions")
    void testProcessQuestionBlank() {
        VoiceChatResponse responseNull = voiceConversationService.processQuestion(null);
        assertEquals("ERROR", responseNull.getAnswerType());
        assertTrue(responseNull.getAnswer().contains("could not hear"));

        VoiceChatResponse responseBlank = voiceConversationService.processQuestion("   ");
        assertEquals("ERROR", responseBlank.getAnswerType());

        verify(chatService, never()).answerForVoice(anyString());
    }

    @Test
    @DisplayName("processQuestion delegates valid question to chatService.answerForVoice")
    void testProcessQuestionSuccess() {
        when(chatService.answerForVoice("What is BMSCE?")).thenReturn(
                new VoiceChatResponse("BMSCE is an engineering college in Bengaluru.", "COLLEGE_KNOWLEDGE")
        );

        VoiceChatResponse response = voiceConversationService.processQuestion("  What is BMSCE?  ");
        assertNotNull(response);
        assertEquals("COLLEGE_KNOWLEDGE", response.getAnswerType());
        assertEquals("BMSCE is an engineering college in Bengaluru.", response.getAnswer());

        verify(chatService, times(1)).answerForVoice("What is BMSCE?");
    }

    @Test
    @DisplayName("ChatService answerForVoice searches vector store and returns PDF grounded answer")
    void testAnswerForVoiceWithChunks() {
        ChatService realChatService = new ChatService(
                documentRetrievalService,
                null,
                null,
                null,
                mock(org.springframework.ai.chat.model.ChatModel.class),
                null
        );
        ReflectionTestUtils.setField(realChatService, "chatClient", chatClient);

        RetrievedChunk chunk = new RetrievedChunk(
                "BMSCE offers Computer Science, Information Science, Electronics, and Mechanical Engineering.",
                1L,
                "admissions.pdf",
                1,
                1,
                0.88
        );
        when(documentRetrievalService.search("What branches are available?")).thenReturn(List.of(chunk));

        when(chatClient.prompt().system(anyString()).user(anyString()).call().content())
                .thenReturn("[SOURCE: PDF] BMSCE offers **Computer Science**, Information Science, Electronics, and Mechanical Engineering.");

        VoiceChatResponse response = realChatService.answerForVoice("What branches are available?");
        assertEquals("COLLEGE_KNOWLEDGE", response.getAnswerType());
        assertFalse(response.getAnswer().contains("**"), "Markdown bold symbols must be stripped for speech");
        assertTrue(response.getAnswer().contains("Computer Science"));
    }

    @Test
    @DisplayName("ChatService answerForVoice falls back to General AI when vector store is empty")
    void testAnswerForVoiceFallbackWhenEmpty() {
        ChatService realChatService = new ChatService(
                documentRetrievalService,
                null,
                null,
                null,
                mock(org.springframework.ai.chat.model.ChatModel.class),
                null
        );
        ReflectionTestUtils.setField(realChatService, "chatClient", chatClient);

        when(documentRetrievalService.search("What is gravity?")).thenReturn(List.of());

        when(chatClient.prompt().system(anyString()).user(anyString()).call().content())
                .thenReturn("Gravity is a fundamental natural force attracting objects with mass towards each other.");

        VoiceChatResponse response = realChatService.answerForVoice("What is gravity?");
        assertEquals("GENERAL_AI", response.getAnswerType());
        assertTrue(response.getAnswer().contains("fundamental natural force"));
    }

    @Test
    @DisplayName("ChatService answerForVoice handles vector store exception gracefully and falls back to LLM")
    void testAnswerForVoiceVectorStoreException() {
        ChatService realChatService = new ChatService(
                documentRetrievalService,
                null,
                null,
                null,
                mock(org.springframework.ai.chat.model.ChatModel.class),
                null
        );
        ReflectionTestUtils.setField(realChatService, "chatClient", chatClient);

        when(documentRetrievalService.search(anyString()))
                .thenThrow(new VectorStoreException("ChromaDB connection refused", new RuntimeException("connection refused")));

        when(chatClient.prompt().system(anyString()).user(anyString()).call().content())
                .thenReturn("BMS College of Engineering is located in Basavanagudi, Bengaluru.");

        VoiceChatResponse response = realChatService.answerForVoice("Where is BMSCE?");
        assertEquals("GENERAL_AI", response.getAnswerType());
        assertTrue(response.getAnswer().contains("Basavanagudi"));
    }

    @Test
    @DisplayName("ChatService answerForVoice handles LLM failure gracefully without throwing")
    void testAnswerForVoiceLlmFailure() {
        ChatService realChatService = new ChatService(
                documentRetrievalService,
                null,
                null,
                null,
                mock(org.springframework.ai.chat.model.ChatModel.class),
                null
        );
        ReflectionTestUtils.setField(realChatService, "chatClient", chatClient);

        when(documentRetrievalService.search(anyString())).thenReturn(List.of());
        when(chatClient.prompt().system(anyString()).user(anyString()).call().content())
                .thenThrow(new RuntimeException("Gemini quota exceeded"));

        VoiceChatResponse response = realChatService.answerForVoice("Where is BMSCE?");
        assertEquals("ERROR", response.getAnswerType());
        assertTrue(response.getAnswer().contains("temporarily unable"));
    }
}
