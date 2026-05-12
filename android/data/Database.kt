package com.example.jalsanchay.data

import androidx.room.*
import kotlinx.coroutines.flow.Flow

@Entity(tableName = "rainfall_entries")
data class RainfallEntry(
    @PrimaryKey(autoGenerate = true) val id: Int = 0,
    val date: String,
    val rainfallMm: Double,
    val litersSaved: Double
)

@Dao
interface RainfallDao {
    @Query("SELECT * FROM rainfall_entries ORDER BY date DESC")
    fun getAllEntries(): Flow<List<RainfallEntry>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertEntry(entry: RainfallEntry)

    @Query("SELECT SUM(litersSaved) FROM rainfall_entries")
    fun getTotalLiters(): Flow<Double?>
}

@Database(entities = [RainfallEntry::class], version = 1)
abstract class AppDatabase : RoomDatabase() {
    abstract fun rainfallDao(): RainfallDao
}
