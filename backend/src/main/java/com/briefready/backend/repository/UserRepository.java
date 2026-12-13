package com.briefready.backend.repository;

import com.briefready.backend.entity.UserEntity;
import java.util.Optional;
import org.springframework.stereotype.Repository;

@Repository
public class UserRepository {

    private final InMemoryBriefReadyStore store;

    public UserRepository(InMemoryBriefReadyStore store) {
        this.store = store;
    }

    public UserEntity save(UserEntity user) {
        return store.saveUser(user);
    }

    public Optional<UserEntity> findByEmailIgnoreCase(String email) {
        return store.findUserByEmailIgnoreCase(email);
    }

    public boolean existsByEmailIgnoreCase(String email) {
        return store.existsUserByEmailIgnoreCase(email);
    }
}
