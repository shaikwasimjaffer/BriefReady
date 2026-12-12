package com.briefready.backend.security;

import com.briefready.backend.entity.UserEntity;
import com.briefready.backend.repository.UserRepository;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

@Service
public class BriefReadyUserDetailsService implements UserDetailsService {

    private final UserRepository userRepository;

    public BriefReadyUserDetailsService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @Override
    public UserDetails loadUserByUsername(String email) throws UsernameNotFoundException {
        if (email == null || email.isBlank()) {
            throw new UsernameNotFoundException("Email is required.");
        }
        UserEntity user = userRepository.findByEmailIgnoreCase(email.trim())
            .orElseThrow(() -> new UsernameNotFoundException("Account not found."));
        return new BriefReadyUserPrincipal(user);
    }
}
