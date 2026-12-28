package com.iwilllearn.api.repository;

import com.iwilllearn.api.domain.AuthProvider;
import com.iwilllearn.api.domain.OAuthAccount;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface OAuthAccountRepository extends JpaRepository<OAuthAccount, UUID> {

    /** Primary OAuth login lookup: who does this provider identity belong to? */
    Optional<OAuthAccount> findByProviderAndProviderUserId(
            AuthProvider provider, String providerUserId);

    boolean existsByProviderAndProviderUserId(AuthProvider provider, String providerUserId);

    List<OAuthAccount> findByUserId(UUID userId);

    Optional<OAuthAccount> findByUserIdAndProvider(UUID userId, AuthProvider provider);

    List<OAuthAccount> findByEmailIgnoreCase(String email);
}
