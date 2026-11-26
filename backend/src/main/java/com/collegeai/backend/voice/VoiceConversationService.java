
package com.collegeai.backend.voice;

import com.collegeai.backend.dto.VoiceChatResponse;
import com.collegeai.backend.service.ChatService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

@Service
public class VoiceConversationService {

    private static final Logger logger = LoggerFactory.getLogger(VoiceConversationService.class);
    private final ChatService chatService;

    public VoiceConversationService(ChatService chatService) {
        this.chatService = chatService;
    }

    public VoiceChatResponse processQuestion(String question) {
        if (question == null || question.isBlank()) {
            logger.warn("Voice question received was null or empty.");
            return new VoiceChatResponse(
                    "I could not hear your question. Please repeat it.",
                    "ERROR"
            );
        }

        String trimmed = question.trim();
        logger.info("Processing voice question: '{}' (length={})", trimmed, trimmed.length());
        long start = System.currentTimeMillis();

        VoiceChatResponse response = chatService.answerForVoice(trimmed);

        long duration = System.currentTimeMillis() - start;
        logger.info("Voice question completed in {} ms (type={})", duration, response.getAnswerType());
        return response;
    }
}
