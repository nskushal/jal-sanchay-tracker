package com.example.jalsanchay.ui

import androidx.lifecycle.*
import com.example.jalsanchay.data.RainfallEntry
import com.example.jalsanchay.data.RainfallDao
import kotlinx.coroutines.launch

class MainViewModel(private val dao: RainfallDao) : ViewModel() {

    val allEntries = dao.getAllEntries().asLiveData()
    val totalLiters = dao.getTotalLiters().asLiveData()

    private val _roofArea = MutableLiveData<Double>(0.0)
    val roofArea: LiveData<Double> = _roofArea

    private val _tankCapacity = MutableLiveData<Double>(5000.0)
    val tankCapacity: LiveData<Double> = _tankCapacity

    fun setConfig(area: Double, capacity: Double) {
        _roofArea.value = area
        _tankCapacity.value = capacity
    }

    fun addRainfall(rainfallMm: Double) {
        val area = _roofArea.value ?: 0.0
        val saved = area * rainfallMm * 0.0929 * 0.8
        
        viewModelScope.launch {
            dao.insertEntry(
                RainfallEntry(
                    date = java.time.LocalDate.now().toString(),
                    rainfallMm = rainfallMm,
                    litersSaved = saved
                )
            )
        }
    }
}
