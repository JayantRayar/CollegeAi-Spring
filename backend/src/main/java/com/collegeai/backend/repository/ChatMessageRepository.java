package com.collegeai.backend.repository;

import com.collegeai.backend.entity.ChatMessage;
import com.collegeai.backend.entity.MessageRole;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ChatMessageRepository
        extends JpaRepository<ChatMessage, Long> {

    List<ChatMessage> findAllByConversationIdOrderByCreatedAtAscIdAsc(
            Long conversationId
    );

    List<ChatMessage> findByConversationIdOrderByCreatedAtDescIdDesc(
            Long conversationId,
            Pageable pageable
    );

    List<ChatMessage> findByRoleOrderByCreatedAtDesc(
            MessageRole role,
            Pageable pageable
    );
}